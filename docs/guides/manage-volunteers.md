# Manage volunteers, roles, projects and tasks

This guide is for team leads and staff administrators. It covers replying to applications, giving
tasks, and listing roles and projects on the website.

## Before you start

Sign in to the staff portal with your own account. Leads see their own teams. Administrators see
every team. Use test people in preview.

## Start with Needs you

**Needs you** is the first screen. Each row names a person, says what they are waiting for, and has
one button. The most overdue row comes first.

| Row                       | Due                                    | What to do                                         |
| ------------------------- | -------------------------------------- | -------------------------------------------------- |
| New member                | 7 days after joining                   | [Welcome them](./welcome-a-new-member.md)          |
| Welcomed, no team         | 7 days after the welcome               | Suggest a team                                     |
| Application or answer     | 3 days after it was sent               | Accept, ask a question or decline                  |
| On a team, no task        | 3 days after joining the team          | Give a first task                                  |
| Finished a task           | 3 days after they said it was finished | Check it and confirm                               |
| First task done           | 7 days after the first task            | Give another task                                  |
| Team without a lead       | No date                                | Choose a lead who can sign in                      |
| Listing without a contact | No date                                | Choose a person or a team, or take it off the site |

Leads also get one email a day, after 8 AM in Las Vegas, when a reply is late.

**Pipeline** shows the same people by stage: Joined, Welcomed, On a team or project, First task
done, Regular and Left. The portal works out each stage from what happened. Nobody sets it by hand.

## Reply to an application

1. Open the person from **Needs you** or **Applications**. You see what they wrote, how to reach
   them, when they are free and whether they agreed to calls and texts.
2. Choose one:
   - **Accept.** Pick a first task and a finish date. They get one email with the task, your name
     and email, and the next team meeting.
   - **Ask a question.** They get an email and answer in their account. The question and answer stay
     on the application.
   - **Decline.** They get an email with other ways to help. You can add a note.

Call or text only when the page says **OK to call or text about volunteering**. A phone number alone
is not permission.

## Suggest a team

Open a welcomed member and select **Suggest a team**. The portal emails them an invitation. A lead
sees the person's name, interests and free hours. Contact details appear once the person applies.

## Give and confirm tasks

Write something that takes an hour or two. When someone says a task is finished, open it and select
**Confirm it is finished**. They get a thank-you email.

These tasks are for getting started. Ongoing project work stays in Notion.

## Post a role or project

Each has its own page in the staff portal, under **Open to volunteers**, and its own page on the
website.

| Kind    | Use it for                                    | Website page      |
| ------- | --------------------------------------------- | ----------------- |
| Role    | An ongoing position, for a few hours a week   | `/join/roles/`    |
| Project | Work with an end date, with or without a team | `/join/projects/` |

1. Open **Volunteer roles** or **Volunteer projects**, and select **Add**.
2. Fill in the form. Both need a summary, the time it takes, and a team or a contact. A project also
   needs its kind of work, which the website groups projects by, and a last day to apply.
3. Select **Put it on the website**. It also appears in member accounts.

It leaves the website after its last day. Change the date to keep it up, or select **Take it off the
website** to close it early. People who already applied still get a reply. Leads can post for their
own teams.

If the database is down, the website shows the last copy it saved, up to a week old. A change you
just made may not show until the database is back, and nobody can apply until then.

A project can have no team. Only an administrator can post one, and the contact has to be an
administrator. When you accept someone onto it, the portal leaves **Team** at **No team** and they
get their first task without joining one.

## Set the next meeting and joining rules

On the team page, select **Change the meeting** to save the date, time and place. It appears in
acceptance emails and in each member's account.

Administrators can select **Let members join right away** on one team at a time. It turns itself off
after 60 days.

## Send applications to a Discord channel

Administrators choose the channel and who is pinged.

1. Open **Applications** and select **Discord alerts**.
2. Choose a **Channel**. The list has every channel the LVBT bot can post in. To add one, give the
   bot permission to view the channel and send messages in Discord, then reload the page.
3. Choose **Who to ping**: one administrator or one Discord role. Administrators appear once they
   connect Discord in their member account. A role appears when Discord lets the bot mention it.
4. Select **Save**, then **Send a test alert** and check the channel.

Each new application then posts within about a minute. The alert shows the role, team and reply
date, and links to the application. It leaves out the applicant's name, because a Discord message
stays after someone deletes their LVBT account. Team leads still get their email.

If the person can no longer be pinged, alerts keep posting without a ping and the page says so. To
stop alerts, choose **Alerts off** and save.

The portal tries a failed alert five times over about an hour, then shows it in **Needs you**. Fix
the bot's access to the channel, then select **Send again**.

## If an email did not go out

Administrators see **Emails** in **Needs you**. The portal tries each email five times over about an
hour. Open the row to see who missed one, fix the cause, then select **Send them again**. What the
email was about is already saved.
