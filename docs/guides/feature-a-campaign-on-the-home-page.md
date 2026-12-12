# Feature a campaign on the home page

This guide shows how to put a campaign or call to action in the home page's "Take part" panel, and
how to make it appear and disappear on set dates. Use it for anything time-bound, such as Week
Without Driving, so the home page never promotes something that has already ended.

## Before you start

- Complete [local setup](../tutorials/first-time-setup.md) and create a branch for your change.
- The Vegas Urbanist Social Club card is always first and comes from the calendar. This guide covers
  the cards after it.

Run commands from the repository root. Follow these steps:

1. Add a JSON file to `apps/site/src/content/features/`, for example `week-without-driving.json`:

   ```json
   {
     "title": "Week Without Driving",
     "body": "Ride transit, walk, or bike for a week and tell us what you find.",
     "href": "https://lvwwd.org/",
     "linkLabel": "Join the challenge",
     "order": 0,
     "showFrom": "2027-09-15T00:00:00-07:00",
     "showUntil": "2027-10-09T00:00:00-07:00"
   }
   ```

2. Set the dates:
   - `showFrom` is optional. Leave it out to show the card as soon as it merges.
   - `showUntil` is optional. The card disappears at this time. Leave it out for an ongoing
     campaign.
   - Write the offset (`-07:00` in summer, `-08:00` in winter) so the time is Pacific.
3. Set `order`. Lower numbers come first. The panel shows at most two of these cards, so a card with
   a high number waits until one ahead of it expires.
4. Commit, push, and open a pull request.

The site rebuilds at 6 AM and 6 PM Pacific, so a card appears or disappears within 12 hours of its
dates. Expired files can stay in the folder. Delete them when they are no longer useful as a record.
