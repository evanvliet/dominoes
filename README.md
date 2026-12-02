# Dominoes Scorekeeper

A lightweight browser-based scorekeeper for domino games. Record games quickly, compare player performance over time, and explore trends with simple, mobile-friendly analytics.

## Usage

Visit:

https://evanvliet.github.io/dominoes

You will see the main scoring tab. At the start of a game, tap the player who has the highest double; that player starts. Type `?` (or tap the help icon) for instructions. Help and status messages use larger text for readability. Who starts alternates on each hand.

<img src="screenshots/first_screen.png" alt="Score screen waiting for selection of the player with the highest double" width="300">

At the start of a game, both player tiles show a green dot until you select who has the highest double. The keypad is disabled until you select a player; clicking it or elsewhere on the score screen shows the starting instructions. The status box confirms who goes first. After selecting the starting player, add scores by entering a number and clicking on the scorer.
After some play, the status lists recent scores.
Click the red **X** to delete a score, and possibly replace by adding another score.

<img src="screenshots/after_scores.png" alt="Score screen with recent scores" width="300">

When a player *dominoes* (plays all their tiles), the hand ends. First, enter any score from that play, then tap the domino tile below the **9** to mark the hand complete. The status area reports hand totals and who goes first next; player tiles are not highlighted during play. The message remains until the next click, which also performs its normal action and restores the recent-score display.
After a domino, the player with the most points above the top score wins. The status area reports the winner and final score. Tap a player with the highest double to begin the next game.

The middle tab is STATS; when games span at least three distinct years, it has a year filter (All or a year with recorded games). Use the arrows to move through years; the year field also accepts a year with recorded games. Double-click the year field to cycle forward at one-second intervals. It starts at the earliest year when All is selected, stops at the last year, and any click stops it at the year currently shown. Click the first section to cycle through points, averages, and games. The middle cycles through graphs of game and point scores, then all completed games in chronological date-and-score order. The history opens at the latest game; press `k` to scroll toward the past and `j` toward the future. The third has three histograms; click to see winning margins for each player, and another for both.

Screenshots: 

| Statistics | Options |
| :--- | :--- |
| <img src="screenshots/stats.png" alt="Statistics tab showing totals, recent games, and win margins" height="350"> | <img src="screenshots/options.png" alt="Options tab showing contest and score settings" height="350"> |

Last is Options: the Players, Cloud, Options, and Data tabs organize contests, sharing, game settings, and score transfer. Select a contest from the Players list; use **+** to add one or **−** to remove one. Host vs Guest cannot be removed. The Options tab sets dark mode, the top score, and first-player guidance.

### Web App

Browsers can install the app to your home screen
for a more native experience:
* Android (Chrome): Go to the site, tap the three dots beside
the address bar, and select Add to Home screen.
* iOS (Safari): Go to the website, tap the Share button at
the bottom of the screen, and select Add to Home Screen.

### Data

The Data tab displays the selected contest's completed scores as editable text. Copy the text to export it:

    ```text
    Date,Host,Guest
    1978-01-02T18:00,51,49
    1978-01-03T18:00,54,31
    ```

The header contains the player names, followed by dates, times and scores. Edit or paste data and select **Import** to add scores to the current contest; the header must match its player names. Existing timestamps are retained, and status reports how many records were added. Edits to existing rows do not change saved scores. For testing, use data from [test75](test/test75) with its matching player names.

Removing a contest on Players erases its local data and cloud link after confirmation, but leaves the server copy. To restore it, select or add the same player names, then enable Cloud with the matching backup ID.

To share scores, deploy [code.gs](code.gs) as an Apps Script web app at the endpoint configured in [index.html](index.html). On the Cloud tab, enter a hard-to-guess backup ID and an optional scorekeeper, then select **Enable**. The scorekeeper defaults to the first player; this setting is saved locally, while the scorekeeper is recorded on uploaded scores. Enabling links to an existing matching sheet and syncs its scores, or creates a new sheet; there is no separate Save action. To change settings while enabled, disable Cloud and enable it again after editing the fields. The app does not rename the previous sheet. Treat the ID as a password: anyone with it can download the contest and add scores. The server creates a four-column sheet with room for 500 scores plus its header row, then adds rows as needed.

Completed games are uploaded when possible, and linked contests sync with the server at startup or when selected, at most once per day. Cloud updates are append-only. An identical score at an existing minute is ignored; if the same minute already has different scores, the server's record is kept. Cloud scores cannot be edited or erased from the app. A local erase removes the local contest and its link only; downloading it again creates a local copy of the latest server scores.

The server reads ISO timestamps, spreadsheet date cells, and legacy JavaScript date strings in the Date column. Redeploy [code.gs](code.gs) after updating it so the web app uses the current script.

## Why This Exists

Long time friend Peter and I have played dominoes for years. We kept scores on scraps of paper, and graphs on sheets of graph paper taped together. Here's a gallery of those:

| Games / Points | Histogram / Scores |
|-|-|
|<img src="history/games.jpg" alt="Games" width="250">|<img src="history/hist.jpg" alt="Games" width="250">. |
|<img src="history/scores.jpg" alt="Games" width="250">|<img src="history/points.jpg" alt="Games" width="250">|

We would scheme on an alternative to pencil-and-paper scorekeeping: a fast, browser-based alternative that preserves game history and reveals who is really winning over time. It would:

* Preserve game history permanently
* Track lifetime statistics automatically
* Surface winning trends and rankings
* Provide useful charts and insights
* Run in any modern browser

The arrival of AI coding tools was too tempting, and this is the result.

### More info
See [prompts](prompts.md) for the initial development logs.
And [info](info.md) has AI genearted feature details.
