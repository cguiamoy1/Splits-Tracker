# KKB Club · Changelog

One version per major change, newest first.

## 1.61 · 2026-12-11 · Split card doesn't move when editing
- Tapping Edit on a split card no longer moves anything above Splits: view and edit share one layout, and edit mode adds dotted underlines to what you can change (name, date, expense names and amounts)
- The split name is edited in place, like the plan title; Edit and Save are the same size
- Included and Co-organizers: the chips keep their size with a small remove × on the corner, and "+ Add" sits on the label line; Co-organizers shows in view mode too ("None" when there are none)
- Expenses: rows keep their layout with no pencil buttons; in edit mode tap a row to open the Edit expense card; "+ Add expense" takes the place of the count
- Categories, Covered shares, Sharing and Delete split sit at the bottom in edit mode; Sharing choices are dotted text that open the phone's own list (no ⌄ arrows)
- Text fields and amounts use the app's keyboard and keypad with the blinking cursor

## 1.60 · 2026-12-11 · In-app keypad and keyboard
- On phones, number fields on your side (fee amounts and rates, payment and expense amounts, rates, shares) open the app's own keypad docked at the bottom of the card instead of the iPhone keyboard, so iOS's AutoFill bar no longer shows for them
- The keypad bar says what you're typing (e.g. "Fee amount") with Done on the right; keys 1–9, 0, decimal point and delete; two decimal places at most
- The card makes room above the keypad and scrolls the field into view; tapping outside or Done finishes, and totals and previews update as you type
- Text fields on your side (plan and split names, notes, friend names, search, currency codes) open the app's own keyboard in the same style: letters with shift (capital at the start and after a full stop), 123 for numbers and symbols (incl. ₱), #+= for more symbols, space, return and delete; Done on the bar
- The admin PIN, friends' pages and computers keep their normal keyboard
- Fix: the keypad and keyboard bar shows only Done (no label of what you're typing; the field already shows it)
- Fix: the field you're typing in shows a thin blue blinking cursor after the last character, and nothing else changes: no blue underline, no second dotted line, no focus ring, on every card

## 1.59 · 2026-12-11 · Plan details text size
- Everything in the plan card's Plan details is 16px (amount paid, length, due day, "Additional fees:", Flat fee / Interest), so it matches the fee amount and interest rate fields, which stay 16px so iPhones don't zoom in when you tap them
- Fix: the dotted line under the fee amount or interest rate is only as wide as what's typed, with the text on the left

## 1.58 · 2026-12-11 · Schedule and payments in one list
- The plan card's Schedule and Payments sections are merged: every row is two lines, the due date and amount, then the status
- Status lines: "Paid" + the date it was paid (the payment that finished that row), "Overdue · ₱2,300.00 left", "Due next", "Upcoming"
- Each row starts with a circle showing its number, coloured by status (green paid, red overdue, amber due next, grey upcoming); the fee row shows F, or % for interest
- In edit mode, paid dates (and the part paid on a partly paid row) are dotted and open an Edit payment card: amount, date paid, note, which rows the payment covers, other payments on the same row, Save and Remove payment
- The dot key under the schedule is removed

## 1.57 · 2026-12-11 · Plan card section spacing
- The plan card uses the split card's section system: a divider under the header and above Schedule, Payments and Delete, with 16px between blocks and 12px from each divider to its section
- One line between payments instead of a double line
- Delete plan has 12px of space from the note above it

## 1.56 · 2026-12-11 · Compact plan schedule
- The Schedule on the plan card shows one line per payment: number (or Fee / Interest), a status dot with the due date, and the amount
- A second line only shows when there's something to act on: "Overdue · ₱2,300.00 left" in red, or "₱700.00 paid · ₱2,300.00 left"; the number and amount stay on the date's line
- A dot key under the list (Paid, Overdue, Due next, Upcoming) shows only the statuses in the plan
- The Schedule heading shows what's left, e.g. "4 months · ₱8,300.00 left", or "all paid"
- Amounts across the owner view no longer have gaps around the comma and point ("₱3,000.00" instead of "₱3 , 000 . 00")

## 1.55 · 2026-12-11 · Cards stay put when the keyboard opens
- Tapping a field on any card (plan title, amounts, notes, names) no longer slides the whole screen up when the phone keyboard opens: the card keeps its place and the keyboard covers its bottom
- If the keyboard would hide the field, only the card's own content scrolls to show it
- When the keyboard closes, the card and the page behind it are back where they were
- Fix: the page behind an open card is now fully frozen (iOS could still scroll it), and the card is held in place on every frame while the keyboard slides in, instead of being put back after it finished
- Fields are marked as not passwords, cards or addresses (autocomplete off), so iOS is less likely to offer AutoFill buttons above the keyboard; password fields keep AutoFill
- Fix: no more beige strip under an open card when Safari's toolbar shrinks: the page behind the card is held with a lighter lock, and the card's white continues past its bottom edge on phones
- Fix: tapping a field in a card stops iOS from sliding the screen at all (the app focuses the field itself, so iOS has nothing to scroll to); the card keeps its full height and the keyboard covers its bottom instead of the card being cut short; the cursor goes to the end of the text

## 1.54 · 2026-12-11 · Dotted underline spacing
- Every dotted underline (split card, Edit expense card, plan card, and small editable values like percentages, currencies and rates) sits 2px up into the tails of letters like g, p and y, at every text size
- Letters that cross the line get a thin edge in the card colour so they don't merge with the dots
- Fields keep the same size, so nothing moves
- Fix: the line is placed from the letters' real tails and never closer than 1.5px under letters without tails, so it no longer cuts through small text; the edge around crossing letters is 1px; on dropdown values the line stops where the text ends
- Fix: dotted lines no longer jump when tapping Edit or changing the fee (each line is placed before the card is drawn, and the old border no longer fades out underneath it)
- Fix: in edit mode the start date is the same size as "Started" (14px), on the plan card and the split card
- Fix: the plan name is edited in place, so it stays on exactly the same line in view and edit mode on every phone (still 40 characters, Enter to finish)
- Fix: tapping the start date on a plan opens a full date picker (day, month and year); on monthly plans the day picked also sets the due day
- Fix: the Additional fees section keeps one fixed height; a missing fee amount or rate only shows (in red, in the fee note line) after tapping Save, so nothing moves while choosing or typing

## 1.53 · 2026-12-11 · Plan card doesn't move when editing
- Tapping Edit or Save on the plan card no longer moves anything: view and edit share one layout, and edit mode only adds dotted underlines and swaps Edit for Save
- The Monthly / Weekly switch shows in view mode too (read-only); the Additional fees line, its note and the progress ring are the same in both modes
- Record a payment and Remind stay in place (faded) while editing; the "Changing the months…" note sits at the bottom next to Delete plan
- Payment rows keep their height when the edit and remove buttons appear

## 1.52 · 2026-12-11 · Additional fees on the plan card
- Plan card shows "Additional fees: None", "₱300.00 flat fee" or "5% interest · ₱600.00"
- When editing or creating a plan, tap the value for a small floating menu (None, Flat fee, Interest); the amount or rate goes in a blank beside it, with the ₱ or % centered in the blank
- The fee section keeps the same height whichever option is picked, so the schedule never moves; the note under it says when it's due (and how much interest adds)
- The plan title's dotted underline is only as long as the title, like the split card
- The "trip total went up" note no longer shows while editing

## 1.51 · 2026-12-11 · Plan row details and start date
- Plan rows use the plan card's wording: "4 months", then "Due every 25th of the month" (weekly: "Due every Friday")
- Plan rows always show 4 detail lines: the fee line reads "₱300.00 fee", "5% interest · ₱1,800.00", or "No fees added"
- Plan card: the start line always shows the full date of the first payment with the month spelled out ("Started October 25, 2026"), in view and edit mode and when switching Monthly / Weekly

## 1.50 · 2026-12-11 · Organizers on split cards
- Every split card ends with who organizes it: "Organized by you", "Organized by you and Olive", "Organized by you, Olive, and Hana", or "Organized by Ben" for a friend's split
- Your co-organizers show only on your own splits

## 1.49 · 2026-12-11 · Split card totals and version number
- Split cards show at most two money lines, totals per currency: "Owed to you ₱12,960.00 + THB 7,200.00" and "You owe ₱900.00" (open the split to see who owes what)
- The You sheet shows the version number from this changelog (one number per major change)

## 1.48 · 2026-12-11 · New demo data
- 20 demo splits with different groups of people, owed currencies (PHP, JPY, KRW, THB, SGD, USD, some mixed), co-organizers, and 6 splits organized by friends; 13 demo friends
- 10 demo payment plans: monthly and weekly, flat fee, 5% interest or none, several currencies, overdue and upcoming
- History is unchanged; anyone who already opened the demo gets the new data the next time demo data is turned on

## 1.47 · 2026-12-11 · Name limits
- Split names and plan names stop at 40 characters
- Long names, even one long word, wrap inside their own column instead of running into the date, people or buttons

## 1.46 · 2026-12-11 · Payment plan card
- Tapping a plan opens its card from the bottom, like a split: the plan title in bold with the friend's name under it, the start date, a Monthly or Weekly tag, amount paid, length, due day, fee or interest, and a big progress ring
- Record a payment (primary) and Remind (soft) buttons, then the schedule (each payment marked paid, overdue, due or upcoming) and the payments; no status pill on the card
- Edit works like the split card: dotted underlines on what you can change, Save, and "Save your changes?" if you close; payments get edit and remove buttons, and Delete plan sits at the bottom
- Weekly plans: in edit mode a Monthly / Weekly switch turns months into weeks and the due day into a day of the week; friends see "8 weeks, due every Friday" on their page
- Changing the length keeps paid months or weeks as they are and re-splits what's still owed
- Fee or interest as a sentence: "Add a flat fee or interest"; either one is added once, due with the first payment, and a link switches between them
- New payment plans open in the same card in edit mode, with "Plan name" and "Pick a friend" guiding text and a live schedule; Create stays off until a friend and what it covers are picked
- Friend picker: search your friends (with their balance), or type a new name to add them to People
- Plans tab rows keep "Cara · Laptop" on one line

## 1.45 · 2026-12-11 · Design system pass
- No text smaller than 13px; tappable values match the size of their line
- One Lucide icon per action: x for every close button, Lucide icons in the tab bar and + menu, no "open" arrows on rows
- Icon buttons (edit, copy link, remind) are light-blue rounds; soft buttons have no border
- Switches (Monthly / Weekly, Equally / By percentage) are rounded pills with blue selected text, 32px tall

## 1.44 · 2026-12-10 to 12-11 · Plans, History and People tabs
- Each tab sits on one white card with the tab name at the top, like the Splits tab
- Plan rows: details on separate lines with the status pill below, and a progress ring on the right as tall as the details; the ring is blue while in progress and green at 100%
- Filter pills keep their size when selected (only the border turns blue, 1.5px)
- Design rule: a pill button and the round icon button beside it are always the same height (36px), including the + menu

## 1.43 · 2026-12-10 · + menu and updates
- The + button opens a vertical menu: Split, Record a payment, Payment plan
- This changelog
- The app checks for a new version when it comes back on screen (and every few minutes) and refreshes itself, unless you're in the middle of an edit

## 1.42 · 2026-12-10 · Tab bar, header and Splits card
- Rounded bottom tab bar with a sliding blue pill, tab names that swipe out from their icon, and the + button
- Header: no greeting; the save status is an icon beside the title (spinning arrows while saving, green check when saved)
- Splits tab on one card: dashed split outlines whose dashes march while pressed, and Show / Hide paid splits; no unpaid count in the heading
- No text selection on long press and no double-tap zoom anywhere

## 1.41 · 2026-12-10 · Balance card and splits list
- Balance card: one line per currency, regular weight, aligned to the right edge, green for owed to you and red for you owe, no arrows
- Splits list rows show who owes you and who you owe in each currency, with the full date and the people on the right
- Unpaid splits show 5 at a time and scroll; paid splits unfold under their own row, 3 at a time, sliding in one by one

## 1.40 · 2026-12-09 · Converted amounts and drafts
- Split card: the converted amount ("2,960.00 in PHP") sits as plain text under the expense amount, with "paid back in …" under Paid by
- Edits are drafts until Save; closing with unsaved edits asks Save / Discard / Keep editing (split card, edit expense, new split, edit friend)

## 1.39 · 2026-12-09 · Currencies per expense
- Each expense can have its own currency; pay it back in that currency or your main currency at a typed rate, with today's rate shown
- A split can owe in several currencies
- Reference rates from Frankfurter, with ExchangeRate-API as backup, checked at most hourly
- Fix: the demo switch no longer gets stuck after saving

## 1.38 · 2026-12-09 · Organizers and filters
- Splits organized by someone else are view-only, with an "Organized by" row
- Splits tab: All / Organized by you / Organized by others pills, with paid splits tucked into their own row
- Edit expense: currency field beside the total with a searchable list; Main currency setting
- Demo data includes splits organized and paid by friends

## 1.37 · 2026-12-09 · Edit expense card
- Total on top, Paid by and Split between as pills, an Equally / By percentage switch, and a receipt of amounts that line up
- IOUs became ordinary splits
- "Who went" became "Included"; title underlines only as long as the title; no zoom when tapping a percentage
- The app version shows at the bottom of the You sheet

## 1.36 · 2026-12-09 · Split card
- Everything at a glance and read-only until Edit; editing happens in the same card with dotted underlines on what you can change
- Header: name, date, then Included and Co-organizers as pills with x and + Add
- Expenses grouped by category, each listing who shares it; tap an amount for a receipt of each person's share
- "Splits" shows who pays whom, including settled payments; covered shares as a small card per person
- Save pill instead of Done; scroll position kept while editing; sharing moved to the bottom

## 1.35 · 2026-12-09 · New phone layout
- Balance card with detail sheets, Splits / Plans / History / People, and a + button
- Splits and friend edits open as bottom sheets; round close buttons on all cards
- Switch between real and demo data (demo never touches the tracker)
- Co-organizers per split, with their links, and per-split view settings

## 1.34 · 2026-12-09 · Summary, friends and plans
- Summary: person rows open a pop-up card; paid trips hidden in each breakdown
- Friends & access: read-only rows with a pencil to edit and Save
- Payment plans: tap a plan to open it; the schedule fits on phones

Earlier versions: see the git history.
