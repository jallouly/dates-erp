"""Sections 1-5: introduction, Windows install, getting started, roles, catalog."""

from reportlab.lib.units import mm
from reportlab.platypus import CondPageBreak, PageBreak, Spacer

from guide_frame import h1, h2, h3, toc_rows
from guide_style import (CONTENT_W, P, bullets, callout, cmd as _cmd,
                         field_table, filecard as _filecard, steps, table)

TOC = [
    ("1", "Introduction - what this system does", None),
    ("2", "Installing the system on a Windows PC", None),
    ("3", "Getting started - signing in and finding your way", None),
    ("4", "Roles and who can do what", None),
    ("5", "Catalog - setting up your products (Super office)", None),
    ("6", "Purchasing - buying dates and packaging", None),
    ("7", "Sorting - turning raw dates into sorted grades", None),
    ("8", "Packing - producing finished goods", None),
    ("9", "Stock - seeing what you have and where", None),
    ("10", "Sales - selling to customers", None),
    ("11", "Logistics - deliveries and transfers", None),
    ("12", "Returns - goods coming back or going back", None),
    ("13", "Stock counts - checking the shelves against the system", None),
    ("14", "Approvals - the Super office inbox", None),
    ("15", "HR - workers, agents, attendance and payroll", None),
    ("16", "Reports", None),
    ("17", "Administration - accounts, settings, audit log", None),
    ("18", "Batch codes and traceability explained", None),
    ("19", "Troubleshooting and common messages", None),
    ("20", "Daily routine by role - quick reference", None),
    ("21", "Glossary", None),
]


def build():
    F = []

    # ---------------- Contents ----------------
    F.append(h1("", "Contents"))
    F.append(toc_rows(TOC))
    F.append(PageBreak())

    # ---------------- 1. Introduction ----------------
    F.append(h1("1", "Introduction - what this system does",
                "This system runs the whole life of your dates: from the cartons that arrive "
                "from the farm, through sorting and packing, to the moment a customer's order "
                "leaves the store. It also handles your workers, their attendance and their pay."))

    F.append(h2("The one idea behind everything"))
    F.append(P("Stock is never typed in by hand. Every carton that enters or leaves your stores "
               "does so because somebody recorded a real event: a purchase, a sorting run, a "
               "packing run, a delivery, a transfer, a return or an approved correction. "
               "Because of that, every single number in the system can be explained: who did it, "
               "when, and on which document."))

    F.append(callout("rule", "Two rules that apply everywhere in the system", [
        "<b>1. New records take effect immediately.</b> When you record a purchase, a sorting "
        "run, a packing run, a sale, a transfer or a delivery, it is live at once. Nobody has "
        "to approve it first, so work is never held up.",
        "<b>2. Changing something that was already recorded needs Super office approval.</b> "
        "Editing, cancelling or correcting an existing record creates a request that Super "
        "office must approve. Nothing changes until they do.",
    ]))

    F.append(h2("The four kinds of stock"))
    F.append(P("Everything the system tracks belongs to one of four families. Each has its own "
               "fixed unit, and each is counted separately at every location."))
    F.append(table(
        ["Family", "What it is", "Unit counted"],
        [["Raw dates", "Dates exactly as they arrive from the supplier, unsorted",
          "Carton of 25 kg"],
         ["Sorted dates", "Dates after sorting into grades; can also be sold in bulk",
          "Carton of 20 kg"],
         ["Finished goods", "Packed, labelled product ready for the customer",
          "Master carton"],
         ["Packaging materials", "Master cartons, bottoms, covers, trays, stickers",
          "Piece"]],
        widths=[32 * mm, CONTENT_W - 32 * mm - 33 * mm, 33 * mm]))

    F.append(Spacer(1, 10))
    F.append(h2("How work flows through the system"))
    F.append(P("A carton of dates travels through the business like this. Each arrow is a screen "
               "somebody fills in."))
    F.append(table(
        ["Step", "Who does it", "What happens to stock"],
        [["1. Raw purchase", "Purchasing",
          "Raw dates arrive. A raw batch is created and added to stock."],
         ["2. Sorting entry", "Sorting",
          "Raw cartons are consumed; sorted cartons are created under new batches."],
         ["3. Packing entry", "Packing",
          "Sorted cartons and packaging materials are consumed; finished master cartons are created."],
         ["4. Sale", "Sales",
          "Quantities are reserved so nobody else can sell them. Nothing leaves yet."],
         ["5. Delivery", "Logistics",
          "Batches are picked and stock is deducted. This is when goods truly leave."]],
        widths=[30 * mm, 26 * mm, CONTENT_W - 56 * mm]))

    F.append(Spacer(1, 8))
    F.append(callout("info", "Why the sale and the delivery are two separate steps", [
        "When Sales records an order the goods are <b>reserved</b>: they still sit in your store, "
        "but they show as unavailable to everyone else, so the same cartons can never be promised "
        "to two customers. Only when Logistics confirms the delivery is stock actually deducted.",
    ]))

    F.append(PageBreak())

    # ---------------- 2. Installing on Windows ----------------
    F.append(h1("2", "Installing the system on a Windows PC",
                "Two steps: unzip the folder, then double-click two files. "
                "There is nothing to type and nothing to install on the PC. "
                "You do not need to know anything about computers beyond this page."))

    F.append(callout("info", "What this actually does", [
        "The system runs as a small web server on this PC, and you use it through your normal "
        "web browser. Everything it needs travels inside the folder you were sent - nothing is "
        "installed into Windows, and you will not be asked for an administrator password.",
        "Your data stays on this computer.",
    ]))

    F.append(h2("Step 1 - unzip the folder you were sent"))
    F.append(steps([
        "Find <font name='Courier-Bold'>date-company-system.zip</font>, usually in your "
        "<b>Downloads</b> folder.",
        "Right-click it and choose <b>Extract All...</b>",
        "Pick where to put it - <b>Documents</b> is a good choice - and click <b>Extract</b>. "
        "It is a large folder, so give it a minute.",
        "The folder opens. Inside you will see two files whose names begin with "
        "<b>1 -</b> and <b>2 -</b>. Those are the only two you ever need.",
    ]))
    F.append(Spacer(1, 3))
    F.append(callout("warn", "You must extract it first", [
        "Windows lets you peek inside a .zip without extracting it, but nothing will work from "
        "there. Always use <b>Extract All</b> first.",
    ]))

    F.append(h2("Step 2 - double-click the two files, in order"))
    F.append(P("Just double-click, and read what each window tells you."))

    F.append(Spacer(1, 2))
    F.append(_filecard("1 - INSTALL FIRST",
                       "Double-click this one <b>first, once, ever</b>. A black window opens and "
                       "prepares everything - it takes a few minutes and prints a lot of text, "
                       "which is completely normal. <b>This step needs the internet.</b> "
                       "Wait until it says <b>FINISHED</b>, then close it."))
    F.append(Spacer(1, 5))
    F.append(_filecard("2 - START THE SYSTEM",
                       "Double-click this every time you want to use the system. A black window "
                       "opens and your browser appears on its own after a few seconds, already "
                       "on the sign-in page."))

    F.append(Spacer(1, 6))
    F.append(callout("warn", "The black window is the system", [
        "While you are using the system, that black window must stay open. Minimise it if it is "
        "in the way, but do not close it - closing it switches the system off.",
        "When you have finished for the day, simply close it.",
        "Tomorrow, open the folder and double-click <b>2 - START THE SYSTEM</b> again. "
        "You never repeat step 2.",
    ]))

    F.append(Spacer(1, 4))
    F.append(callout("info", "If the browser does not open by itself", [
        "No problem - open your browser yourself and type this address:",
        "<font name='Courier-Bold' size=10>http://localhost:3000</font>",
    ]))


    F.append(h2("Step 3 - sign in"))
    F.append(P("The sample data includes one account per department so you can see how the "
               "system changes for each role. Sign out from the top right to switch."))
    F.append(table(
        ["Username", "Password", "Role"],
        [["super", "ChangeMe123!", "Super office - full control, approves everything"],
         ["office", "Demo12345!", "Office - sees all, changes nothing, creates returns"],
         ["purchasing", "Demo12345!", "Purchasing - raw purchases and material receipts"],
         ["sorting", "Demo12345!", "Sorting - sorting entries"],
         ["packing", "Demo12345!", "Packing - packing entries"],
         ["sales", "Demo12345!", "Sales - sales and customers"],
         ["logistics", "Demo12345!", "Logistics - deliveries, transfers, stock counts"],
         ["hr", "Demo12345!", "HR - workers, attendance, payroll"]],
        widths=[28 * mm, 30 * mm, CONTENT_W - 58 * mm]))
    F.append(Spacer(1, 5))
    F.append(callout("warn", "Change these passwords before real use", [
        "They are printed here so you can try the system. Before anyone uses it for real work, "
        "sign in as <b>super</b>, open <b>User Accounts</b>, reset every password and delete the "
        "demo accounts you do not need.",
    ]))

    F.append(h2("What is already loaded"))
    F.append(P("So you can try things straight away, the system starts with two locations, two "
               "raw date types, two sorted grades, five packaging materials, one product model "
               "with its full bill of materials, a supplier, two workers, and "
               "<b>200 cartons of raw dates</b> plus packaging stock."))

    F.append(h3("A five-minute tour"))
    F.append(P("Sign in as <b>super</b> and follow the chain the business really runs:"))
    F.append(steps([
        "<b>Sorting -> New sorting entry.</b> Take 40 cartons of the raw batch and produce 45 "
        "cartons of Grade A. Watch it work out the loss and the yield.",
        "<b>Packing -> New packing entry.</b> 500g Consumer Box, 3 cartons used, 9 master "
        "cartons produced. It deducts the packaging automatically and fills in the expiry date.",
        "<b>Sales -> New sale.</b> Add a customer on the spot and sell 5 master cartons. The "
        "stock becomes reserved, not deducted.",
        "<b>Logistics -> Confirm delivery.</b> It suggests the oldest batch first. Confirm, and "
        "now the stock really leaves.",
        "<b>Reports -> Traceability lookup.</b> Type the FIN batch code and see the whole chain "
        "back to the supplier.",
        "<b>Sales -> Request cancel</b>, then open the <b>Approvals inbox</b> as super. That is "
        "the approval rule in action.",
    ]))

    F.append(h2("If something goes wrong"))
    F.append(table(
        ["What happens", "What to do"],
        [["The black window flashes and disappears instantly",
          "Windows blocked the file because it came from a zip. Right-click the file, choose "
          "<b>Properties</b>, tick <b>Unblock</b> at the bottom if it is there, click <b>OK</b>, "
          "and try again."],
         ["A blue box says 'Windows protected your PC'",
          "Click <b>More info</b>, then <b>Run anyway</b>."],
         ["Lots of text scrolls past, some of it looks like warnings",
          "Normal. Only worry if the window stops before saying <b>FINISHED</b>."],
         ["The browser did not open on its own",
          "Open your browser and type <b>http://localhost:3000</b> yourself."],
         ["The browser says the page cannot be reached",
          "The system is not running. Double-click <b>2 - START THE SYSTEM</b> and wait a few "
          "seconds."],
         ["It says it cannot download, or the setup stops early",
          "<b>1 - INSTALL FIRST</b> needs an internet connection. Check you are online and "
          "double-click it again."],
         ["It says something is already using port 3000",
          "The system is already running in another black window. Use that one, or close it and "
          "start again."],
         ["You want to wipe the sample data and start clean",
          "Close the black window, then ask Aziz - it is one command and he will talk you "
          "through it."]],
        widths=[56 * mm, CONTENT_W - 56 * mm]))

    F.append(Spacer(1, 6))
    F.append(callout("tip", "Running it for the whole company later", [
        "What is described here runs the system on one PC for one person to try. To let the "
        "whole office use it from their own computers, it needs to be installed on the company "
        "server with a proper web address and HTTPS. Ask your developer when you are ready for "
        "that step.",
    ]))

    F.append(PageBreak())

    # ---------------- 3. Getting started ----------------
    F.append(h1("3", "Getting started - signing in and finding your way",
                "Everyone has their own account. There is no public sign-up: only Super office "
                "creates accounts, one per worker."))

    F.append(h2("Signing in"))
    F.append(steps([
        "Open the system's web address in any browser (Chrome, Edge, Firefox or Safari). "
        "It works on a computer, a tablet or a phone.",
        "Type the <b>username</b> and <b>password</b> that Super office gave you.",
        "Press <b>Sign in</b>. You land on your dashboard.",
    ]))

    F.append(callout("warn", "If you get your password wrong five times", [
        "The account is locked for <b>15 minutes</b> as a protection against strangers guessing "
        "passwords. Wait 15 minutes and try again, or ask Super office to reset your password.",
        "You are also signed out automatically after <b>8 hours</b>. Just sign in again.",
    ]))

    F.append(h2("The dashboard"))
    F.append(P("The dashboard is your home page. It has two parts."))
    F.extend(bullets([
        "<b>Alert cards</b> at the top: things that need attention today. You only see the "
        "alerts that concern your role (see the table below).",
        "<b>Module tiles</b> below: every part of the system you are allowed to open. If a "
        "module is not on your dashboard, your role does not have access to it.",
    ]))
    F.append(Spacer(1, 6))
    F.append(table(
        ["Alert", "Means", "Shown to"],
        [["Pending approvals", "Requests are waiting for a decision", "Super office"],
         ["Reserved sales awaiting delivery", "Orders are sold but not yet delivered",
          "Super office, Logistics"],
         ["Low stock", "An item is at or below its minimum level",
          "Super office, Purchasing"],
         ["Expiry watch", "Finished batches are approaching their expiry date",
          "Super office, Office, Logistics"]],
        widths=[52 * mm, CONTENT_W - 52 * mm - 40 * mm, 40 * mm]))

    F.append(Spacer(1, 10))
    F.append(h2("Moving around"))
    F.extend(bullets([
        "The <b>palm tree</b> at the top left of any page takes you back to the dashboard.",
        "The small link under it (for example 'Purchasing') goes back one step.",
        "<b>Log out</b> is at the top right of the dashboard. Always log out on a shared computer.",
    ]))

    F.append(h2("Buttons and badges you will see"))
    F.append(table(
        ["What you see", "What it means"],
        [["An amber button such as <b>Post purchase</b>", "Saves the record and applies it to stock immediately."],
         ["<b>Submit for approval</b>", "Creates a request. Nothing changes until Super office approves it."],
         ["A grey <b>View only</b> badge", "Your role can read this screen but not change anything on it."],
         ["<b>+ Add row</b> / <b>+ Add line</b>", "Adds another line to a form that accepts several items."],
         ["A red message at the top of a form", "The record was not saved. The message explains why."]],
        widths=[58 * mm, CONTENT_W - 58 * mm]))

    F.append(Spacer(1, 8))
    F.append(callout("tip", "Nothing is ever deleted", [
        "Items, customers, suppliers and workers are <b>deactivated</b>, never removed, so your "
        "history and reports stay complete. Sales are cancelled, not deleted. This is deliberate: "
        "it is what makes the audit trail trustworthy.",
    ]))

    F.append(PageBreak())

    # ---------------- 3. Roles ----------------
    F.append(h1("4", "Roles and who can do what",
                "There are eight roles. A role decides which modules appear on the dashboard and "
                "what can be done inside them. Every permission is checked on the server, so a "
                "role can never reach a screen it is not entitled to."))

    F.append(h2("The eight roles at a glance"))
    F.append(table(
        ["Role", "In one sentence"],
        [["Super office", "Full control of everything, plus the only role that approves requests."],
         ["Office", "Sees everything and owns all reports, but changes nothing - except creating returns."],
         ["HR", "Adds workers and agents, marks attendance, runs payroll."],
         ["Sales", "Registers sales and customers, sees available stock and their own sales."],
         ["Purchasing", "Records raw purchases and material receipts, adds suppliers, watches stock."],
         ["Sorting", "Records sorting entries; sees raw and sorted stock."],
         ["Packing", "Records packing entries; sees sorted, materials and finished stock."],
         ["Logistics", "Confirms deliveries, moves stock between locations, runs stock counts."]],
        widths=[30 * mm, CONTENT_W - 30 * mm]))

    F.append(Spacer(1, 10))
    F.append(h2("Full permission matrix"))
    F.append(P("<b>Full</b> = create, view and request changes. <b>Create</b> = add new records. "
               "<b>View</b> = read only. <b>Approve</b> = decide on requests. "
               "A dash means no access at all."))

    hdr = ["Module", "Super", "Office", "HR", "Sales", "Purch.", "Sort.", "Pack.", "Logi."]
    rows = [
        ["Catalog and settings", "Full", "View", "-", "-", "View", "-", "-", "-"],
        ["Raw purchases and receipts", "Full", "View", "-", "-", "Create", "-", "-", "View"],
        ["Sorting entries", "Full", "View", "-", "-", "View", "Create", "View", "View"],
        ["Packing entries", "Full", "View", "-", "-", "View", "-", "Create", "View"],
        ["Sales", "Full", "View", "-", "Create", "-", "-", "-", "View"],
        ["Deliveries and transfers", "Full", "View", "-", "Own", "-", "-", "-", "Create"],
        ["Returns", "Approve", "Create", "-", "-", "-", "-", "-", "View"],
        ["Stock (all locations)", "Full", "View", "-", "Avail.", "View", "Raw+Srt",
         "Srt+Mat+Fin", "View all"],
        ["Stock counts", "Approve", "View", "-", "-", "-", "-", "-", "Create"],
        ["Workers and agents", "Approve", "View", "Create", "-", "-", "-", "-", "-"],
        ["Attendance and payroll", "Full", "View", "Full", "-", "-", "-", "-", "-"],
        ["Reports", "Full", "Full", "Own", "Own", "Own", "Own", "Own", "Own"],
        ["Approvals inbox", "Full", "-", "-", "-", "-", "-", "-", "-"],
        ["Audit log", "Full", "-", "-", "-", "-", "-", "-", "-"],
        ["User accounts", "Full", "-", "-", "-", "-", "-", "-", "-"],
    ]
    first = 44 * mm
    rest = (CONTENT_W - first) / 8
    # Keep the 15-row matrix whole rather than stranding a row on the next page.
    F.append(CondPageBreak(400))
    F.append(table(hdr, rows, widths=[first] + [rest] * 8, font_size=7))
    F.append(Spacer(1, 4))
    F.append(P("<font size=8 color='#78716C'><b>Abbreviations:</b> "
               "Avail. = available quantities only &nbsp;&middot;&nbsp; "
               "Raw+Srt = raw and sorted dates &nbsp;&middot;&nbsp; "
               "Srt+Mat+Fin = sorted dates, materials and finished goods &nbsp;&middot;&nbsp; "
               "Own = only that department's own records.</font>"))

    F.append(Spacer(1, 6))
    F.append(callout("info", "Office is the 'eyes everywhere' role", [
        "Office can open every operational screen and every report, but cannot change any of "
        "them. The single exception is creating returns - and even those go to Super office "
        "for approval before stock moves.",
    ]))

    F.append(PageBreak())

    # ---------------- 4. Catalog ----------------
    F.append(h1("5", "Catalog - setting up your products",
                "The catalog is the list of everything your business handles. It must be filled "
                "in before any daily work can start, because every other screen picks from it. "
                "Only Super office can add or change catalog items; Office and Purchasing can look."))

    F.append(callout("tip", "Do this first, once", [
        "Set up the catalog on day one: locations, raw types, sorted types, materials, then "
        "product models with their bill of materials. After that you will only touch it when "
        "a genuinely new product or material appears.",
    ]))

    F.append(h2("What lives in the catalog"))
    F.append(P("Open <b>Catalog</b> from the dashboard. There are five catalog screens, plus "
               "shortcuts to customers and suppliers."))

    F.append(h3("4.1 Locations"))
    F.append(P("Every place you store goods: the headquarters, each rented cold room, anywhere "
               "else. Stock is always counted per location, and Logistics can transfer between them."))
    F.append(field_table([
        ("Name", "What staff call it, for example 'Cold Room 1'."),
        ("Type", "Headquarters, rented cold room, or other."),
        ("Address", "Optional, useful for rented rooms."),
    ]))

    F.append(h3("4.2 Raw date types"))
    F.append(P("The kinds of dates you buy from farms, for example Deglet Nour. Always counted "
               "in cartons of 25 kg."))
    F.append(field_table([
        ("Name", "The variety name."),
        ("Code", "A short unique code, for example DN."),
        ("Minimum stock", "In cartons. When total stock falls to this number or below, a "
                          "low-stock alert appears for Purchasing and Super office. Set 0 for no alert."),
    ]))

    F.append(h3("4.3 Sorted date types"))
    F.append(P("The grades that come out of sorting, for example Grade A. Counted in cartons "
               "of 20 kg."))
    F.append(field_table([
        ("Name and code", "As for raw types."),
        ("Sellable in bulk", "Tick this if you sell this grade directly to customers without "
                             "packing it. Only ticked grades appear as bulk options on the sale screen."),
        ("Minimum stock", "In 20 kg cartons, for low-stock alerts."),
    ]))

    F.append(h3("4.4 Product models (finished goods)"))
    F.append(P("A product model is one finished product, for example '500g Box'. It tells the "
               "system how much date goes into a master carton, how long it keeps, and which "
               "packaging materials it consumes."))
    F.append(field_table([
        ("Name and SKU", "The product name and its unique code."),
        ("Sorted date type consumed", "Which grade this product is packed from. Packing will "
                                      "refuse a batch of a different grade."),
        ("Consumer boxes per master carton", "How many small boxes go inside one master carton, "
                                             "for example 12."),
        ("Net weight per consumer box", "In kilograms, for example 0.5. The system shows you the "
                                        "resulting net kg per master carton."),
        ("Shelf life (months)", "Used to fill in the expiry date automatically at packing time."),
        ("Minimum stock", "In master cartons, for low-stock alerts."),
    ]))

    F.append(Spacer(1, 6))
    F.append(h3("Bill of materials (BOM) - the most important part"))
    F.append(P("Open a product model and click <b>BOM</b>. Here you list every packaging material "
               "the product uses. Each line has a material, a quantity, and a basis:"))
    F.extend(bullets([
        "<b>Per box</b> - the quantity is used for each consumer box. A model with 12 boxes per "
        "master carton and 1 sticker per box consumes 12 stickers per master carton.",
        "<b>Per master carton</b> - the quantity is used once per master carton, typically the "
        "master carton itself.",
    ]))
    F.append(Spacer(1, 4))
    F.append(callout("warn", "The BOM drives automatic stock deduction", [
        "Every time Packing records a run, the system removes exactly these materials from that "
        "location's stock. If the BOM is wrong or empty, your packaging stock will drift away "
        "from reality. Check each model's BOM carefully before going live.",
    ]))

    F.append(h3("4.5 Packaging materials"))
    F.append(P("Master cartons, bottoms, covers, food trays and stickers all live here. They are "
               "counted in pieces. Give each one a minimum stock level so Purchasing is warned "
               "before you run out mid-production."))

    F.append(h3("4.6 Customers and suppliers"))
    F.append(P("These are not set up in advance - they are created as you work:"))
    F.extend(bullets([
        "<b>Suppliers</b> are added by Purchasing (Purchasing -> Suppliers). A supplier is "
        "required on every raw purchase so traceability reaches back to the farm.",
        "<b>Customers</b> are added by Sales, on the spot, while registering a sale. There is no "
        "price list: each customer's price is typed in on each sale, because every customer has "
        "his own price.",
    ]))
    F.append(Spacer(1, 4))
    F.append(callout("info", "Changing a customer needs approval", [
        "Anyone with sales access can request a change to a customer's name, phone or notes, or "
        "request deactivation - but Super office must approve it before it takes effect. "
        "Creating a brand new customer needs no approval.",
    ]))

    F.append(PageBreak())
    return F
