"""Read-only D1 capture, encrypted R2 backups and isolated recovery verification."""
import argparse
import datetime as dt
import hashlib
import gzip
import io
import json
import os
import pathlib
import re
import subprocess
import sys
import tarfile
import tempfile
import urllib.error
import urllib.request
import uuid

import snapshot

ACCOUNT = '2557b5c2e166292ded0f8425b73075e9'
DATABASE = 'dcde8dbd-d827-4405-85b4-97bc2accc906'
BUCKET = 'lvbt-member-backups'
LATEST = 'production/latest.json'
# The bucket's 30-day expiry covers production/ only. This copy is overwritten after every
# verified backup, so a long outage cannot expire the newest good backup with the rest.
LAST_GOOD = 'last-good/receipt.json'
LAST_GOOD_OBJECT = 'last-good/backup.tar.gz.age'
MAX_BYTES = 100 * 1024 * 1024
MAX_ERROR_BYTES = 8192
MAX_ERROR_CODES = 8
QUOTA_MESSAGE = re.compile(
    r"account has exceeded D1['’]s (?:free tier daily row (?:read|write)|maximum daily rows? (?:read|written)) limit",
    re.IGNORECASE)


class D1HttpError(Exception):
    def __init__(self, diagnostic):
        super().__init__('D1 request failed')
        self.diagnostic = diagnostic


def d1_http_failure(error):
    status = error.code if type(error.code) is int and 100 <= error.code <= 599 else None
    category = 'provider_authorization' if status in (401, 403) else 'provider_http_error'
    codes = []
    try:
        raw = error.read(MAX_ERROR_BYTES)
        payload = json.loads(raw)
        entries = payload.get('errors', []) if isinstance(payload, dict) else []
        if isinstance(entries, list):
            for entry in entries[:32]:
                if not isinstance(entry, dict):
                    continue
                code = entry.get('code')
                if type(code) is int and 0 <= code <= 2**31 - 1 and code not in codes and len(codes) < MAX_ERROR_CODES:
                    codes.append(code)
                message = entry.get('message')
                if category != 'provider_authorization' and isinstance(message, str) and QUOTA_MESSAGE.search(message):
                    category = 'database_daily_quota'
    except Exception:
        # Error bodies are untrusted and may be truncated, invalid or unreadable.
        pass
    finally:
        try:
            error.close()
        except Exception:
            pass
    return D1HttpError({'event': 'member_backup_d1_http_error', 'http_status': status,
                        'category': category, 'cloudflare_error_codes': codes})


def required(name):
    value = os.environ.get(name, '').strip()
    if not value:
        raise ValueError('Required backup configuration is missing: ' + name)
    return value


def request_json(token, sql):
    # A list is sent as one D1 batch, which runs as a single SQL transaction.
    body = ({'batch': [{'sql': s, 'params': []} for s in sql]} if isinstance(sql, list)
            else {'sql': sql, 'params': []})
    request = urllib.request.Request(
        f'https://api.cloudflare.com/client/v4/accounts/{ACCOUNT}/d1/database/{DATABASE}/query',
        data=json.dumps(body).encode(),
        headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            raw = response.read(MAX_BYTES + 1)
    except urllib.error.HTTPError as error:
        raise d1_http_failure(error) from None
    if len(raw) > MAX_BYTES:
        raise ValueError('Snapshot API response exceeds capacity; review backup design')
    return json.loads(raw)


def read_only(statements):
    if not statements or any(not s.lstrip().upper().startswith('SELECT ') for s in statements):
        raise ValueError('Only read-only snapshot queries are permitted')


def checked(result):
    meta = result.get('meta', {}) if isinstance(result, dict) else {}
    if (not isinstance(result, dict) or result.get('success') is not True or not isinstance(result.get('results'), list)
            or any(meta.get(k, 0) for k in ('changes', 'rows_written', 'changed_db'))):
        raise ValueError('D1 snapshot query failed or unexpectedly changed data')
    return result['results']


def query(token, sql):
    read_only([sql])
    response = request_json(token, sql)
    results = response.get('result', [])
    if response.get('success') is not True or len(results) != 1:
        raise ValueError('D1 did not return one complete successful snapshot query')
    return checked(results[0])


def batch(token, statements):
    """Run read-only statements in one D1 batch (one transaction) and return each result's rows."""
    read_only(statements)
    response = request_json(token, list(statements))
    results = response.get('result', [])
    if response.get('success') is not True or not isinstance(results, list) or len(results) != len(statements):
        raise ValueError('D1 did not return every snapshot statement in one batch')
    return [checked(result) for result in results]


def capture(token):
    inventory_rows = query(token, snapshot.INVENTORY_SQL)
    if len(inventory_rows) != 1:
        raise ValueError('Incomplete database inventory')
    inventory = json.loads(inventory_rows[0]['inventory'])
    statements = snapshot.capture_statements(inventory)
    results = batch(token, statements)
    columns = ['schema'] + ['row'] * (len(statements) - 1)
    # complete() rejects a schema that changed between the inventory and the batch.
    return snapshot.assemble(inventory, [[row[c] for row in rows] for c, rows in zip(columns, results)])


def pack(captured, manifest):
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode='w:gz') as archive:
        for name, value in (('snapshot.json', captured), ('manifest.json', manifest)):
            data = json.dumps(value, ensure_ascii=True, separators=(',', ':')).encode()
            item = tarfile.TarInfo(name); item.size = len(data); item.mode = 0o600
            archive.addfile(item, io.BytesIO(data))
    return output.getvalue()


def unpack_restore(plaintext, destination):
    if len(plaintext) > MAX_BYTES:
        raise ValueError('Backup archive exceeds recovery capacity')
    with gzip.GzipFile(fileobj=io.BytesIO(plaintext)) as compressed:
        unpacked = compressed.read(MAX_BYTES + 65537)
    if len(unpacked) > MAX_BYTES + 65536:
        raise ValueError('Expanded backup exceeds recovery capacity')
    with tarfile.open(fileobj=io.BytesIO(unpacked), mode='r:') as archive:
        members = archive.getmembers()
        if len(members) != 2 or {m.name for m in members} != {'snapshot.json', 'manifest.json'}:
            raise ValueError('Unexpected archive contents')
        if any(not m.isfile() or m.size > MAX_BYTES for m in members):
            raise ValueError('Unsafe archive member')
        manifest = json.load(archive.extractfile('manifest.json'))
        if (manifest.get('formatVersion'), manifest.get('accountId'), manifest.get('databaseId')) != (2, ACCOUNT, DATABASE):
            raise ValueError('Backup belongs to a different source or format')
        captured = json.load(archive.extractfile('snapshot.json'))
    return snapshot.restore(captured, destination)


def age(data, decrypt=False):
    if decrypt:
        identity = required('AGE_IDENTITY')
        with tempfile.TemporaryDirectory(prefix='lvbt-recovery-key-') as directory:
            path = pathlib.Path(directory) / 'identity'; path.write_text(identity + '\n'); path.chmod(0o600)
            result = subprocess.run(['age', '--decrypt', '-i', str(path)], input=data, capture_output=True)
    else:
        result = subprocess.run(['age', '--encrypt', '-r', required('AGE_RECIPIENT')], input=data, capture_output=True)
    if result.returncode != 0:
        raise ValueError('Backup encryption or authenticated decryption failed')
    return result.stdout


def store():
    import boto3
    from botocore.config import Config
    return boto3.client('s3', endpoint_url=f'https://{ACCOUNT}.r2.cloudflarestorage.com',
                       aws_access_key_id=required('R2_ACCESS_KEY_ID'),
                       aws_secret_access_key=required('R2_SECRET_ACCESS_KEY'), region_name='auto',
                       config=Config(retries={'max_attempts': 4, 'mode': 'standard'},
                                     connect_timeout=20, read_timeout=120))


def get(client, key, maximum=MAX_BYTES):
    response = client.get_object(Bucket=BUCKET, Key=key)
    body = response['Body']
    try:
        data = body.read(maximum + 1)
    finally:
        body.close()
    if len(data) > maximum:
        raise ValueError('Stored backup exceeds recovery capacity')
    return data


def publish(client, ciphertext, manifest):
    created = dt.datetime.fromisoformat(manifest['createdAt'])
    key = 'production/' + created.strftime('%Y/%m/%d/%H%M%S-') + str(uuid.uuid4()) + '.tar.gz.age'
    checksum = hashlib.sha256(ciphertext).hexdigest()
    client.put_object(Bucket=BUCKET, Key=key, Body=ciphertext, ContentType='application/octet-stream')
    if hashlib.sha256(get(client, key)).hexdigest() != checksum:
        raise ValueError('R2 ciphertext readback differs; backup was not committed')
    pointer = manifest | {'key': key, 'sha256': checksum, 'bytes': len(ciphertext)}
    # Per-backup receipt allows selecting an older retained backup without guessing.
    receipt = json.dumps(pointer, separators=(',', ':')).encode()
    client.put_object(Bucket=BUCKET, Key=key + '.json', Body=receipt, ContentType='application/json')
    client.put_object(Bucket=BUCKET, Key=LATEST, Body=receipt, ContentType='application/json')
    if get(client, LATEST, 8192) != receipt:
        raise ValueError('R2 success pointer readback differs')
    retain(client, ciphertext, pointer)
    return pointer


def last_good_expires(client):
    """True when an enabled lifecycle rule would expire the last good copy; None if unreadable."""
    try:
        rules = client.get_bucket_lifecycle_configuration(Bucket=BUCKET).get('Rules', [])
    except Exception:
        return None
    for rule in rules:
        if rule.get('Status') != 'Enabled' or not ('Expiration' in rule or 'NoncurrentVersionExpiration' in rule):
            continue
        scope = rule.get('Filter') or {}
        prefix = scope.get('Prefix', (scope.get('And') or {}).get('Prefix', rule.get('Prefix', '')))
        if LAST_GOOD.startswith(prefix or ''):
            return True
    return False


def retain(client, ciphertext, pointer):
    client.put_object(Bucket=BUCKET, Key=LAST_GOOD_OBJECT, Body=ciphertext, ContentType='application/octet-stream')
    if hashlib.sha256(get(client, LAST_GOOD_OBJECT)).hexdigest() != pointer['sha256']:
        raise ValueError('Last good backup readback differs')
    receipt = json.dumps(pointer | {'key': LAST_GOOD_OBJECT, 'copyOf': pointer['key']},
                         separators=(',', ':')).encode()
    client.put_object(Bucket=BUCKET, Key=LAST_GOOD, Body=receipt, ContentType='application/json')
    if get(client, LAST_GOOD, 8192) != receipt:
        raise ValueError('Last good receipt readback differs')


def validate_pointer(pointer, now=None, max_hours=26):
    now = now or dt.datetime.now(dt.timezone.utc)
    if (pointer.get('formatVersion'), pointer.get('accountId'), pointer.get('databaseId')) != (2, ACCOUNT, DATABASE):
        raise ValueError('Backup receipt belongs to a different source or format')
    created = dt.datetime.fromisoformat(pointer['createdAt'])
    age_seconds = (now - created).total_seconds()
    if age_seconds < -300 or (max_hours is not None and age_seconds > max_hours * 3600):
        raise ValueError('Latest committed backup is overdue or has a future timestamp')
    key = pointer.get('key', '')
    if key != LAST_GOOD_OBJECT and (not re.fullmatch(r'production/[A-Za-z0-9/_.-]+\.age', key) or '..' in key):
        raise ValueError('Invalid backup object key')
    if not re.fullmatch(r'[a-f0-9]{64}', pointer.get('sha256', '')):
        raise ValueError('Invalid ciphertext checksum')
    if not isinstance(pointer.get('bytes'), int) or not 0 < pointer['bytes'] <= MAX_BYTES:
        raise ValueError('Invalid backup size')


def committed(client, receipt=LATEST, max_hours=26):
    if receipt not in (LATEST, LAST_GOOD) and (not receipt.startswith('production/') or '..' in receipt or not receipt.endswith('.age.json')):
        raise ValueError('Invalid retained backup receipt')
    pointer = json.loads(get(client, receipt, 8192)); validate_pointer(pointer, max_hours=max_hours)
    ciphertext = get(client, pointer['key'])
    if len(ciphertext) != pointer['bytes'] or hashlib.sha256(ciphertext).hexdigest() != pointer['sha256']:
        raise ValueError('Stored ciphertext size or checksum differs from committed backup')
    return pointer, ciphertext


def run(mode, receipt=LATEST):
    os.umask(0o077)
    client = store()
    if mode == 'backup':
        captured = capture(required('D1_READ_TOKEN'))
        created = dt.datetime.now(dt.timezone.utc).isoformat()
        manifest = {'formatVersion': 2, 'accountId': ACCOUNT, 'databaseId': DATABASE, 'createdAt': created}
        with tempfile.TemporaryDirectory(prefix='lvbt-backup-check-') as directory:
            result = snapshot.restore(captured, pathlib.Path(directory) / 'fresh.sqlite')
        pointer = publish(client, age(pack(captured, manifest)), manifest)
        return {'operation': mode, 'createdAt': created, 'encryptedBytes': pointer['bytes'], **result}
    if mode == 'check':
        # Report the retained copy first, so a stale or expired latest backup still shows what survives.
        kept, _ = committed(client, LAST_GOOD, max_hours=None)
        expires = last_good_expires(client)
        print(json.dumps({'event': 'member_backup_last_good', 'createdAt': kept['createdAt'],
                          'lifecycleExpires': expires}), flush=True)
        if expires:
            raise ValueError('A bucket lifecycle rule would expire the last good backup copy')
        pointer, _ = committed(client)
        if (kept['sha256'], kept['createdAt']) != (pointer['sha256'], pointer['createdAt']):
            raise ValueError('Last good copy differs from the latest committed backup')
        return {'operation': mode, 'createdAt': pointer['createdAt'], 'ciphertextVerified': True,
                'lastGoodVerified': True}
    max_hours = {LATEST: 26, LAST_GOOD: None}.get(receipt, 30*24)
    pointer, ciphertext = committed(client, receipt, max_hours=max_hours)
    with tempfile.TemporaryDirectory(prefix='lvbt-isolated-restore-') as directory:
        result = unpack_restore(age(ciphertext, decrypt=True), pathlib.Path(directory) / 'fresh.sqlite')
    return {'operation': mode, 'createdAt': pointer['createdAt'], **result}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=('backup', 'restore-test', 'check'))
    parser.add_argument('--receipt', default=LATEST, help='Retained .age.json receipt or ' + LAST_GOOD + '; restore-test only')
    args = parser.parse_args()
    if args.receipt != LATEST and args.mode != 'restore-test':
        parser.error('Only restore tests can select an older receipt')
    try:
        print(json.dumps(run(args.mode, args.receipt), sort_keys=True))
    except D1HttpError as error:
        print(json.dumps(error.diagnostic, sort_keys=True), file=sys.stderr)
        return 1
    except Exception as error:
        # Provider exceptions can contain raw SQL or data. Never print them in public CI.
        print('Member backup operation failed (' + type(error).__name__ + '). Check configuration, capacity and provider access; see the recovery guide.', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
