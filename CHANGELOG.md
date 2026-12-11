# KKB Club · Changelog

Each version of the app, newest first. The version number shows at the bottom of the You sheet.

## 2.41 · 2026-12-11
- Demo data: 20 splits (11 new) with different groups of people, owed currencies (PHP, JPY, KRW, THB, SGD, USD, some mixed), co-organizers, and 6 splits organized by friends; 6 new demo friends
- Demo data: 10 payment plans (monthly and weekly, flat fee or 5% interest or none, several currencies, overdue and upcoming); History is unchanged
- Anyone who already opened the demo gets the new data the next time demo data is turned on

## 2.40 · 2026-12-11
- Split names and plan names stop at 40 characters
- Long names wrap inside their own column (split rows, plan rows, the plan card and split card headers) instead of running into the date, people or buttons, even as one long word

## 2.39 · 2026-12-11
- Plan card (edit and new plan): fee or interest is a sentence instead of a switch: "Add a flat fee or interest", where tapping "flat fee" or "interest" adds it; once added, a "Use interest instead" / "Use a flat fee instead" link switches it
- Plan card (edit and new plan): the tappable values ("4 months", "25th", what the plan covers) are the same 15px size as the rest of their line (were 13px)

## 2.38 · 2026-12-11
- Plan card: no status pill (the schedule already shows paid, overdue, due and upcoming for each payment)
- Plan card: Record a payment is a Primary pill and Remind is a Soft pill, both 36px with 13px text and sized to their label (were stretched half-width buttons with 14px text and a blue border)
- Soft buttons (Edit, Remind, Copy link and others) no longer have a blue border, as in the design system

## 2.37 · 2026-12-11
- Plan card: the plan title sits on top in bold with the friend's name under it in grey, then the start line (was "Cara · Laptop" on one line); same in edit mode
- New plan: "Plan name" on top and "Pick a friend" under it
- Plans tab rows stay as "Cara · Laptop"

## 2.36 · 2026-12-11
- Switches follow the design system: Monthly / Weekly and Flat fee / Interest on the plan card, and Equally / By percentage on the Edit expense card, are now rounded pills (pill thumb, blue selected text, 13px, 32px tall) instead of rounded squares

## 2.35 · 2026-12-11
- Plans: tapping a plan opens its card from the bottom (like a split): name, start, Monthly/Weekly tag, amount paid, length, due day, fee or interest, a big progress ring and the status pill, then Record a payment and Remind buttons, the schedule and the payments
- Plans: Edit works like the split card: the parts you can change get a dotted underline (name, start, number of months or weeks, due day), Save, and "Save your changes?" if you close; payments get edit and remove buttons and Delete plan sits at the bottom
- Plans: weekly payments. In edit mode a Monthly / Weekly switch turns months into weeks and the due day into a day of the week; friends see "8 weeks, due every Friday" on their page
- Plans: changing the length keeps paid months or weeks as they are and re-splits what's still owed
- Plans: "+ Add fee or interest" adds a flat fee or a fixed % interest; either one is added once, due with the first payment
- New payment plan opens in the same card, already in edit mode, with grey guiding text ("Pick a friend", "Select what this plan covers") and a live schedule; Create stays off until a friend and what it covers are picked
- Friend picker for new plans: search your friends (with their balance), or type a new name and tap Add to add them to People (name only)
- Design system: no text smaller than 13px, Lucide x for every close button, one light-blue round style for icon buttons (edit, copy link, remind), Lucide icons in the tab bar and + menu, and no more "open" arrows on rows

## 2.34 · 2026-12-11
- Plans: the progress ring is now exactly as tall as the plan's detail lines (about 64px with a fee line, smaller with two lines)

## 2.33 · 2026-12-11
- Filter pills: the selected pill's blue border is 0.5px thicker (1.5px) without changing the pill's size

## 2.32 · 2026-12-11
- Filter pills: the selected pill keeps the same thin border and size (only the border turns blue), so it no longer bulges when tapped

## 2.31 · 2026-12-11
- Plans: the progress ring stays blue while a plan is in progress (even when a payment is overdue) and turns green only at 100%; no more red ring

## 2.30 · 2026-12-11
- + menu: icons now match the pill height (36px) instead of the pills growing to the icon size

## 2.29 · 2026-12-11
- New design rule: a pill button and the round icon button beside it are always the same height (for example Edit/Save and ×)
- + menu: the Split, Record a payment and Payment plan labels are now the same height as their icons

## 2.28 · 2026-12-11
- Plans tab: each plan shows a progress ring on the right (red overdue, blue on track, green completed) instead of the progress bar and ⓘ icon
- Plan details on separate lines (amount paid, then months and due day, then the fee), with the status pill below them

## 2.27 · 2026-12-10
- Plans, History and People tabs sit on one white card with the tab name at the top, like the Splits tab
- Removed the small "Payment plans" and "Your friends" headings inside those cards

## 2.26 · 2026-12-10
- Version numbers now show as 2.26, 2.27 and so on
- The app checks for a new version whenever it comes back on screen (and every few minutes) and refreshes itself, unless you are in the middle of an edit
- This changelog

## 2.25 · 2026-12-10
- + button opens a vertical speed-dial menu (Split, Record a payment, Payment plan)

## 2.24 · 2026-12-10
- Header: double-arrow refresh icon while saving

## 2.23 · 2026-12-10
- Header: save status as an icon beside the title (spinner while saving, green check when saved)

## 2.22 · 2026-12-10
- No double-tap zoom anywhere (pinch zoom still works)

## 2.21 · 2026-12-10
- Split entries: dashes march clockwise while pressed

## 2.20 · 2026-12-10
- Split entries: press thickens border by 1px

## 2.19 · 2026-12-10
- Split entries: dashed border thickens on press instead of disappearing

## 2.18 · 2026-12-10
- No text selection on long press anywhere, except in input fields

## 2.17 · 2026-12-10
- Splits tab on one card: dashed split outlines, Show/Hide paid splits

## 2.16 · 2026-12-10
- Splits heading: drop the unpaid count

## 2.15 · 2026-12-10
- Bottom tab bar: pill stays put when the open tab is tapped again or the page refreshes

## 2.14 · 2026-12-10
- Header: drop the greeting, keep the save status

## 2.13 · 2026-12-10
- Bottom tab bar: tab name swipes out from its icon

## 2.12 · 2026-12-10
- Bottom tab bar: sliding pill animation, no text selection on long press

## 2.11 · 2026-12-10
- Rounded bottom tab bar with + button, section heading below the balance card

## 2.10 · 2026-12-10
- Balance card: regular-weight amounts

## 2.09 · 2026-12-10
- Balance card: align amounts to the card's right edge, green for owed to you, red for you owe

## 2.08 · 2026-12-10
- Splits list rows: show who owes you and who you owe per currency, full date and people on the right

## 2.07 · 2026-12-10
- Splits tab: unpaid list shows 5 and scrolls, paid list shows 3 and scrolls, with a fade; paid cards slide in one by one

## 2.06 · 2026-12-10
- Paid row stays still when tapped: no press shrink, no auto-scroll, no slide

## 2.05 · 2026-12-10
- Splits tab: paid splits unfold and fold smoothly under the Paid row

## 2.04 · 2026-12-10
- Balance card: no arrows on the amounts

## 2.03 · 2026-12-10
- Balance card: one line per currency, same size, no estimate

## 2.02 · 2026-12-09
- Edits are drafts until Save; closing with unsaved edits asks Save / Discard / Keep editing (split card, edit expense, new split, edit friend)

## 2.01 · 2026-12-09
- Split card: converted amount without parentheses

## 2.00 · 2026-12-09
- Split card: no dotted line on the converted amount

## 1.99 · 2026-12-09
- Split card: converted amount is plain text (dotted, not tappable)

## 1.98 · 2026-12-09
- Split card: converted amount '(2,960.00) in PHP' under the expense amount, dotted

## 1.97 · 2026-12-09
- Split card: 'paid back in …' moves under Paid by so the expense amount stays level with its name

## 1.96 · 2026-12-09
- Publish the updated money logic file (logic.js) that the pay-back currency changes need

## 1.95 · 2026-12-09
- Fix: demo switch refused after any save (main currency field mismatch), leaving the You sheet stuck over the screen

## 1.94 · 2026-12-09
- Reference rates: Frankfurter first, ExchangeRate-API as backup; card credits whichever supplied the rate

## 1.93 · 2026-12-09
- Rate attribution link (Rates By Exchange Rate API); check rates at most hourly

## 1.92 · 2026-12-09
- Pay-back currency per expense: settle in the expense's own currency or your main currency at a typed rate (today's rate shown with source); splits can owe in several currencies

## 1.91 · 2026-12-09
- Each expense can have its own currency, converted to the split's currency at a live or typed rate

## 1.90 · 2026-12-09
- Splits filter pills match the split card pills (34px, 14px text)

## 1.89 · 2026-12-09
- Splits tab: paid splits tucked into a 'Paid · N' row at the end of the list

## 1.88 · 2026-12-09
- Splits tab: All / Organized by you / Organized by others pills; Show paid splits switch (unpaid by default)

## 1.87 · 2026-12-09
- Edit expense: currency without dotted line; currency list is a bottom sheet

## 1.86 · 2026-12-09
- Expense amounts in edit mode: no blue highlight on tap

## 1.85 · 2026-12-09
- Edit expense: currency field beside the total (PHP ⌄ with a searchable list); Main currency setting; expense amounts not tappable while editing a split

## 1.84 · 2026-12-09
- Splits organized by someone else are view-only: no Edit, 'Organized by' row, list shows organizer

## 1.83 · 2026-12-09
- Demo data: splits organized and paid by friends where Charlie is only included

## 1.82 · 2026-12-09
- Split card: 'Who went' becomes 'Included'

## 1.81 · 2026-12-09
- Title underline on the split and edit expense cards only as long as the title

## 1.80 · 2026-12-09
- Show the app version at the bottom of the You sheet

## 1.79 · 2026-12-09
- Stop iPhone zooming in when tapping a percentage (16px input, no auto-zoom on focus)

## 1.78 · 2026-12-09
- By percentage: Person / Share / Amount columns so every row lines up

## 1.77 · 2026-12-09
- Close button lines up with Save on the split and edit expense cards

## 1.76 · 2026-12-09
- Edit expense card: total on top, paid by and split between as pills, equally / by percentage switch, receipt of amounts

## 1.75 · 2026-12-09
- IOUs become ordinary splits (one-time conversion on the owner's next open); + menu and new plans create splits only

## 1.74 · 2026-12-09
- Expense details card: even, roomier spacing (option 2)

## 1.73 · 2026-12-09
- Expense details card: receipt layout (total, each person with dotted leaders, split line)

## 1.72 · 2026-12-09
- Split card: dotted underline moves from the expense name to its amount

## 1.71 · 2026-12-09
- Split card: divider under the date

## 1.70 · 2026-12-09
- Split card: dotted-underlined expense names open a detail card with each person's amount

## 1.69 · 2026-12-09
- Revert the tap-to-open expense breakdown (back to v167 split card)

## 1.68 · 2026-12-09
- Split card: tap an expense (chevron by the amount) to reveal each person's share

## 1.67 · 2026-12-09
- Split card: expense split names as plain text

## 1.66 · 2026-12-09
- Split card: 'Split between' chips on each expense; co-organizer + Add lines up

## 1.65 · 2026-12-09
- Split card: expense amounts line up with the expense name

## 1.64 · 2026-12-09
- Split card: covered shares below Splits; expenses list who shares each one

## 1.63 · 2026-12-09
- Split card: covered shares as a small card per person with who picks up how much

## 1.62 · 2026-12-09
- Split card: no + on Splits rows in edit mode

## 1.61 · 2026-12-09
- Record payment card: closing no longer rebuilds the split card; date box forced to fit on iPhone

## 1.60 · 2026-12-09
- Fix: date fields fit inside cards; closing a card on top of a split no longer flashes the split closed

## 1.59 · 2026-12-09
- Split card: settle-up renamed Splits and lists settled payments too

## 1.58 · 2026-12-09
- Split card: center co-organizer pill text in view mode

## 1.57 · 2026-12-09
- Split card: labeled Who went and Co-organizers rows under the date

## 1.56 · 2026-12-09
- Split card: co-organizers as pills with x and + Add, no edit-link rows

## 1.55 · 2026-12-09
- Split card: Save pill instead of Done, keep scroll position on edits, drop Lock (unlock still offered on old locked splits)

## 1.54 · 2026-12-09
- Split card edit: title and date keep their look, with a dotted underline to show they're editable

## 1.53 · 2026-12-09
- Split card header: name, date, then people as pills (editable in edit mode)

## 1.52 · 2026-12-09
- Split card edit: drop the currency field

## 1.51 · 2026-12-09
- Split edit keeps the view's order; who went as pills with x and + Add; sharing moves to the bottom

## 1.50 · 2026-12-09
- Split card: idea 5 layout (category blocks, settle-up as who pays whom); tags renamed to categories

## 1.49 · 2026-12-09
- Split card edit mode: name, date, currency, sharing, co-organizers and tags edited right on the card

## 1.48 · 2026-12-09
- Split card: Edit keeps the same layout and only reveals edit buttons

## 1.47 · 2026-12-09
- Stops renamed to tags: pills with a remove x, one + Add tag button

## 1.46 · 2026-12-09
- Split card: everything at a glance, read-only until Edit; editing happens in the same card

## 1.45 · 2026-12-09
- Split details: add or remove co-organizers and copy their links; show who organized under the split name

## 1.44 · 2026-12-09
- Per-trip view settings (owner and co-organizers), friend edit no longer sets a global view; round close buttons on all cards

## 1.43 · 2026-12-09
- Owner view: switch between real and demo data (demo runs locally, never touches the tracker)

## 1.42 · 2026-12-09
- Owner view: edit friend in a bottom sheet, split sheet leaves space at top, plan info icon beside the status pill

## 1.41 · 2026-12-09
- Owner view: splits open as a bottom sheet; info icon on plan cards

## 1.40 · 2026-12-09
- Owner view: new phone layout (balance card sheets, Splits/Plans/History/People, + button)

## 1.39 · 2026-12-09
- Payment plans: tap the plan to open, no chevron, reveal animation

## 1.38 · 2026-12-09
- Splits naming on owner side, co-organizer access per trip, plan schedule fits phones

## 1.37 · 2026-12-09
- Friends & access: read-only rows with pencil edit and Save, settings list

## 1.36 · 2026-12-09
- Summary: no arrows on rows; hint under the totals

## 1.35 · 2026-12-09
- Summary: person rows open a pop-up card instead of expanding

## 1.34 · 2026-12-09
- Summary: hide paid trips and splits inside each person's breakdown

Earlier versions: see the git history.
