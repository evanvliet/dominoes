# Dominoes Scorekeeper

A lightweight browser-based scorekeeper for domino games. Record games quickly, compare player performance over time, and explore trends with simple, mobile-friendly analytics.

## Usage

Visit:

[github.io/dominoes](https://evanvliet.github.io/dominoes/)

You will see the main scoring tab. At the start of a game, tap the player who has the highest double; that player starts. Type `?` (or tap the help icon) for instructions. Help and status messages use larger text for readability. Who starts alternates on each hand.

<img src="screenshots/first_screen.png" alt="Score screen waiting for selection of the player with the highest double" width="300">

At the start of a game, both player tiles show a green dot until you select who has the highest double. The keypad is disabled until you select a player; clicking it or elsewhere on the score screen shows the starting instructions. The status box confirms who goes first. After selecting the starting player, add scores by entering a number and clicking on the scorer.
After some play, the status lists recent scores.
Click the red **X** to delete a score, and possibly replace by adding another score.

<img src="screenshots/after_scores.png" alt="Score screen with recent scores" width="300">

When a player *dominoes* (plays all their tiles), the hand ends. First, enter any score from that play, then tap the domino tile below the **9** to mark the hand complete. The status area reports hand totals and who goes first next; player tiles are not highlighted during play. The message remains until the next click, which also performs its normal action and restores the recent-score display.
After a domino, the player with the most points above the top score wins. The status area reports the winner and final score. Tap a player with the highest double to begin the next game.

The middle tab is **Stats**; when games span at least three distinct years, it has a year filter (All or a year with recorded games). Use the arrows to move through years; the year field also accepts a year with recorded games. Double-click the year field to cycle forward at one-second intervals. It starts at the earliest year when All is selected, stops at the last year, and any click stops it at the year currently shown. Click the first section to cycle through points, averages, and games. The middle cycles through graphs of game and point scores, then all completed games in chronological date-and-score order. The history opens at the latest game; press `k` to scroll toward the past and `j` toward the future. The third has three histograms; click to see winning margins for each player, and another for both.

Screenshots:

| Stats | Settings |
| :--- | :--- |
| <img src="screenshots/stats.png" alt="Stats tab showing totals, recent games, and win margins" height="350"> | <img src="screenshots/options.png" alt="Settings tab showing contests and the Players, Cloud, Options, and Data subtabs" height="350"> |

The last main tab is **Settings**. Its **Players**, **Cloud**, **Options**, and **Data** subtabs manage contests, sharing, game settings, and score transfer. In Players, select a contest or use **+** to add one and **−** to remove one. The default **Host vs Guest** contest cannot be removed. Options controls dark mode, the target score, and first-player guidance.

### Web App

Browsers can install the app to your home screen
for a more native experience:
* Android (Chrome): Go to the site, tap the three dots beside
the address bar, and select Add to Home screen.
* iOS (Safari): Go to the website, tap the Share button at
the bottom of the screen, and select Add to Home Screen.

### Data

The Data tab displays the selected contest's completed scores as editable text. Copy the text to export it:

```csv
Date,Host,Guest
1978-01-02T18:00,51,49
1978-01-03T18:00,54,31
```

The header contains the player names, followed by dates, times, and scores. Paste or edit the text and select **Import** to add scores to the current contest; the header must match the selected players. Import adds scores for new timestamps. Changing or removing a row that was already saved does not edit or delete that score. Status reports how many records were added. For testing, use data from [test75](test/test75) with its matching player names.

### Google Sheets Backup

Cloud backup stores each contest in a tab of the Google spreadsheet associated with the Apps Script project. To set it up:

1. Attach [code.gs](code.gs) to the spreadsheet that will hold backups, deploy it as an Apps Script web app, and configure the app's endpoint in [index.html](index.html). Set the deployment's access to suit the people who need to use it.
2. In **Settings > Cloud**, enter a backup ID and optional scorekeeper, then select **Enable**. The ID is the sheet-tab name; choose a hard-to-guess value. The scorekeeper defaults to the first player. Its setting is stored locally, and the scorekeeper is recorded with each uploaded score.
3. Enabling links to an existing tab if its player names match exactly, or creates a new tab. There is no separate Save action. To change the ID or scorekeeper while enabled, disable Cloud, edit the settings, and enable it again. The app does not rename the previous tab.

<img src="screenshots/cloud.png" alt="Settings Cloud subtab with the backup ID and scorekeeper fields" width="300">

The script creates a four-column tab with an initial capacity of 500 scores plus a header row, then expands it as needed. Completed games are queued and uploaded when possible. A full sync downloads and merges cloud scores with local scores at startup—after the initial screen appears—or when the contest is selected, at most once per 24 hours. Cloud updates are append-only: an identical score at an existing minute is ignored, and if scores differ for the same minute, the server's score is kept. Cloud scores cannot be edited or erased in the app.

Removing a contest in **Settings > Players** removes its local data and cloud link after confirmation, but leaves the server tab intact. To restore it, select or add the same player names, then link or download the tab using its backup ID.

#### Security and troubleshooting

The script does not authenticate individual app users. The backup ID is a shared secret, not an account or encryption: anyone who can reach the deployed web app and knows the ID can download scores and add scores. If the deployment allows anonymous access, do not rely on Google sign-in or CORS to protect the backup. Use a unique, hard-to-guess ID; do not publish it or put sensitive information in player names or scores. Disabling Cloud only stops syncing from that local app. To invalidate an exposed ID, rename or delete its spreadsheet tab, or restrict/remove the web-app deployment; update the ID in clients that should keep access.

If sync fails, open **Settings > Cloud** and select **Copy diagnostics**. The report includes the failed operation, elapsed time, HTTP status, server message, and app/script versions; it excludes the backup ID. Check that the ID and player names match the spreadsheet tab, that the web app is deployed at the configured endpoint, and that the deployment can access the spreadsheet. The deployment owner can also inspect the Apps Script project's **Executions** for server-side failures. Unsent scores remain local; newly completed games that fail to upload also remain queued. They can be retried on a later sync.

The server reads ISO timestamps, spreadsheet date cells, and legacy JavaScript date strings in the Date column. Redeploy [code.gs](code.gs) after updating it so the web app uses the current script.

## Why This Exists

Long time friend Peter and I have played dominoes for years. We kept scores on scraps of paper, and graphs on sheets of graph paper taped together. Here's a gallery of those:

| Games / Points | Histogram / Scores |
|-|-|
|<img src="history/games.jpg" alt="Historical games chart" width="250">|<img src="history/hist.jpg" alt="Historical win-margin histogram" width="250">|
|<img src="history/scores.jpg" alt="Historical score chart" width="250">|<img src="history/points.jpg" alt="Historical points chart" width="250">|

We would scheme on an alternative to pencil-and-paper scorekeeping: a fast, browser-based alternative that preserves game history and reveals who is really winning over time. It would:

* Preserve game history permanently
* Track lifetime statistics automatically
* Surface winning trends and rankings
* Provide useful charts and insights
* Run in any modern browser

The arrival of AI coding tools was too tempting, and this is the result.

### More info
See [prompts](prompts.md) for the initial development logs.
And [info](info.md) has AI-generated feature details.
