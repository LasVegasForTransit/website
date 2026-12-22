/// <reference types="@cloudflare/workers-types" />

// /account/mailing-list: an old address, kept because emails link to it. The newsletter is now
// one of the choices on /account/leave/.
import { redirect } from '../../join/_page';

export const onRequestGet: PagesFunction = () => redirect('/account/leave/');
