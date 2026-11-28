"""Sections 6-12: purchasing, sorting, packing, stock, sales, logistics, returns."""

from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Spacer

from guide_frame import h1, h2, h3
from guide_style import CONTENT_W, P, bullets, callout, field_table, steps, table


def build():
    F = []

    # ---------------- 5. Purchasing ----------------
    F.append(h1("6", "Purchasing - buying dates and packaging",
                "Purchasing records everything that arrives from outside: raw dates from farms "
                "and packaging materials from suppliers. Both post immediately."))

    F.append(h2("5.1 Recording a raw purchase"))
    F.append(P("Use this every time a delivery of raw dates arrives."))
    F.append(steps([
        "Open <b>Purchasing</b> and click <b>+ New raw purchase</b>.",
        "Choose the <b>supplier</b>. If the farm is not in the list, add it first under "
        "Purchasing -> Suppliers.",
        "Choose the <b>raw date type</b> and enter the number of <b>cartons</b> (25 kg each).",
        "Set the <b>receive date</b> (defaults to today) and the <b>destination location</b> "
        "where the cartons are being stored.",
        "Add <b>notes</b> if useful, then click <b>Post purchase</b>.",
    ]))
    F.append(Spacer(1, 4))
    F.append(callout("info", "What the system does automatically", [
        "It creates a <b>raw batch</b> with a code like <font name='Courier-Bold'>RAW-20260725-001</font>, "
        "stores the supplier and receive date against it, and adds the cartons to stock at that "
        "location. From this moment the batch can be traced all the way to the finished product.",
    ]))

    F.append(h2("5.2 Recording a materials receipt"))
    F.append(P("Use this when packaging materials arrive - master cartons, bottoms, covers, "
               "trays or stickers."))
    F.append(steps([
        "Open <b>Purchasing</b> and click <b>+ New materials receipt</b>.",
        "Choose the <b>material</b> and enter the <b>quantity</b> in pieces.",
        "Choose the <b>supplier</b> (optional) and the <b>destination location</b>.",
        "Set the <b>date</b> and click <b>Post receipt</b>.",
    ]))
    F.append(P("Materials are not batch-tracked - they are simply counted per location."))

    F.append(h2("5.3 Watching stock levels"))
    F.append(P("The Purchasing home page shows the recent purchase and receipt history, and a "
               "<b>Low stock</b> panel listing every item at or below its minimum. Use that panel "
               "as your buying list."))
    F.append(callout("warn", "Purchasing cannot invent new catalog items", [
        "If a new date variety or a new packaging material arrives, Super office must add it to "
        "the catalog first. Ask them, then record the purchase.",
    ]))

    F.append(PageBreak())

    # ---------------- 6. Sorting ----------------
    F.append(h1("7", "Sorting - turning raw dates into sorted grades",
                "A sorting entry records one sorting run: how many raw cartons were taken and "
                "which sorted grades came out of them."))

    F.append(h2("Recording a sorting entry"))
    F.append(steps([
        "Open <b>Sorting</b> and click <b>+ New sorting entry</b>.",
        "Choose the <b>raw batch</b>. The list is ordered oldest first - always take the oldest "
        "batch unless you have a reason not to. The batch you pick also fixes the location and "
        "the raw type.",
        "Enter the <b>cartons taken</b> (25 kg each).",
        "In the <b>outputs</b> table, add one row for every grade produced: the sorted type and "
        "the number of 20 kg cartons. Use <b>+ Add output type</b> for a second or third grade.",
        "Click <b>Post sorting entry</b>.",
    ]))

    F.append(h2("How the loss is calculated"))
    F.append(P("The system works out the sorting loss for you, in kilograms:"))
    F.append(table(
        ["Figure", "How it is calculated"],
        [["Raw kg in", "Cartons taken x 25"],
         ["Sorted kg out", "Sum of (output cartons x 20) across all rows"],
         ["Sorting loss", "Raw kg in - sorted kg out"],
         ["Yield %", "Sorted kg out / raw kg in, shown as a percentage"]],
        widths=[38 * mm, CONTENT_W - 38 * mm]))
    F.append(Spacer(1, 6))
    F.append(P("Example: 40 cartons taken is 1,000 kg. Outputs of 45 cartons of Grade A is 900 kg. "
               "The loss is 100 kg and the yield is 90.0%."))

    F.append(Spacer(1, 6))
    F.append(callout("warn", "If outputs exceed the raw input, the entry is refused", [
        "You will see a message such as 'Outputs (1100 kg) exceed raw input (1000 kg) - check "
        "the carton counts.' This means a number was typed wrongly: you cannot get more dates "
        "out than you put in. Correct the carton counts and post again.",
        "Sorted outputs are counted in whole 20 kg cartons. Any leftover that does not fill a "
        "carton simply counts as part of the loss.",
    ]))

    F.append(h2("What the system does automatically"))
    F.extend(bullets([
        "Removes the raw cartons from that batch and location.",
        "Creates one new <b>sorted batch</b> per output grade, coded like "
        "<font name='Courier-Bold'>SRT-20260725-001</font>, and adds the cartons to stock.",
        "Links each sorted batch back to the raw batch it came from, so traceability continues.",
    ]))

    F.append(PageBreak())

    # ---------------- 7. Packing ----------------
    F.append(h1("8", "Packing - producing finished goods",
                "A packing entry records one production run: sorted dates and packaging materials "
                "go in, finished master cartons come out."))

    F.append(h2("Recording a packing entry"))
    F.append(steps([
        "Open <b>Packing</b> and click <b>+ New packing entry</b>.",
        "Choose the <b>product model</b> you are producing.",
        "Choose the <b>sorted batch</b> being consumed. The list is oldest first. The batch must "
        "be of the grade the model expects, and it fixes the location.",
        "Enter <b>cartons used</b> (20 kg each) and <b>master cartons produced</b>.",
        "Set the <b>production date</b>. Leave <b>expiry date</b> blank to let the system "
        "calculate it, or type one to override.",
        "If any packaging was spoiled beyond the normal recipe, add it under <b>damaged "
        "materials</b>.",
        "Click <b>Post packing entry</b>.",
    ]))

    F.append(h2("What the system does automatically"))
    F.extend(bullets([
        "Removes the sorted cartons used from that batch.",
        "Creates a <b>finished batch</b> coded like <font name='Courier-Bold'>FIN-20260725-001</font>, "
        "linked back to the sorted batch.",
        "Fills the <b>expiry date</b> as production date plus the model's shelf life. A model "
        "with 12 months shelf life packed on 25 July 2026 expires 25 July 2027.",
        "Deducts every packaging material in the model's bill of materials, plus anything you "
        "listed as damaged.",
        "Calculates the date waste in kilograms.",
    ]))

    F.append(Spacer(1, 6))
    F.append(h2("How the waste is calculated"))
    F.append(P("Date waste is what went in, minus what ended up inside the boxes:"))
    F.append(table(
        ["Figure", "How it is calculated"],
        [["Sorted kg in", "Cartons used x 20"],
         ["Product kg out", "Master cartons x boxes per master carton x net weight per box"],
         ["Date waste", "Sorted kg in - product kg out"]],
        widths=[38 * mm, CONTENT_W - 38 * mm]))
    F.append(Spacer(1, 5))
    F.append(P("Example: 3 cartons used is 60 kg. Nine master cartons of a 12 x 0.5 kg model is "
               "54 kg. The waste is 6 kg."))

    F.append(Spacer(1, 6))
    F.append(callout("warn", "Two things the system will block or flag", [
        "<b>Blocked:</b> if the product weight exceeds the sorted weight going in, the entry is "
        "refused - the numbers cannot be right.",
        "<b>Flagged:</b> if waste is above the threshold Super office set in Settings, the entry "
        "is marked 'over threshold' and shown to Super office. It still posts; it is a warning, "
        "not a block.",
    ]))
    F.append(Spacer(1, 4))
    F.append(callout("info", "If materials run out", [
        "If the location does not hold enough of a material in the bill of materials, the entry "
        "is refused with an 'Insufficient stock' message. Record the materials receipt first, "
        "then post the packing run.",
    ]))

    F.append(PageBreak())

    # ---------------- 8. Stock ----------------
    F.append(h1("9", "Stock - seeing what you have and where",
                "The Stock screen is a live picture of every item, at every location, in every "
                "batch. You never type numbers here: it is a read-only view of what the "
                "documents have produced."))

    F.append(h2("Reading the three numbers"))
    F.append(table(
        ["Column", "Meaning"],
        [["On hand", "Physically in the store right now."],
         ["Reserved", "Already promised to a customer on a sale that has not yet been delivered."],
         ["Available", "On hand minus reserved. This is what can still be sold."]],
        widths=[30 * mm, CONTENT_W - 30 * mm]))

    F.append(Spacer(1, 8))
    F.append(h2("What each role sees"))
    F.append(P("The screen shows only the stock families your work requires:"))
    F.append(table(
        ["Role", "Sees"],
        [["Super office, Office, Logistics", "All four families, with full batch detail"],
         ["Purchasing", "All four families, with full batch detail"],
         ["Sorting", "Raw dates and sorted dates"],
         ["Packing", "Sorted dates, packaging materials and finished goods"],
         ["Sales", "A simplified list: available quantity per item and location, no batches"]],
        widths=[58 * mm, CONTENT_W - 58 * mm]))

    F.append(Spacer(1, 8))
    F.append(callout("tip", "Rows marked '(unbatched)'", [
        "Packaging materials are not batch-tracked, so they always appear as '(unbatched)'. "
        "That is normal. Dates and finished goods always carry a batch code.",
    ]))

    F.append(PageBreak())

    # ---------------- 9. Sales ----------------
    F.append(h1("10", "Sales - selling to customers",
                "A sale records what a customer has ordered and at what price. Posting a sale "
                "reserves the stock; it does not yet remove it."))

    F.append(h2("Registering a sale"))
    F.append(steps([
        "Open <b>Sales</b> and click <b>+ New sale</b>.",
        "Pick an existing <b>customer</b>, or leave the dropdown on 'New customer' and type the "
        "name and phone in the fields below - the customer is created with the sale.",
        "Choose the <b>salesman</b>. If you are yourself a salesman with a commission rate, your "
        "name is already selected.",
        "Choose the <b>source location</b> the goods will ship from.",
        "Add one <b>line</b> per product: choose a finished model (sold in master cartons) or a "
        "bulk sorted grade (sold in 20 kg cartons), then the quantity and the unit price. "
        "Use <b>+ Add line</b> for more products.",
        "Click <b>Post sale (reserves stock)</b>.",
    ]))

    F.append(Spacer(1, 4))
    F.append(callout("info", "Prices are always typed by hand", [
        "There is no stored price list, because every customer has his own price. Type the agreed "
        "unit price on every line, every time. The system multiplies it out and stores the total "
        "for the sales and commission reports.",
    ]))

    F.append(h2("The three states of a sale"))
    F.append(table(
        ["Status", "Meaning", "What happens next"],
        [["Reserved", "Recorded and stock is held aside", "Logistics confirms the delivery"],
         ["Delivered", "Batches picked and stock deducted",
          "Nothing - the sale is complete and counts towards commission"],
         ["Cancelled", "Approved cancellation; the reservation is released",
          "Nothing - the record stays visible in history"]],
        widths=[24 * mm, 52 * mm, CONTENT_W - 76 * mm]))

    F.append(Spacer(1, 8))
    F.append(h2("Cancelling a sale"))
    F.append(P("A sale can only be cancelled while it is still Reserved, and only by the person "
               "who created it or by Super office."))
    F.append(steps([
        "Find the sale in the list and click <b>Request cancel</b>.",
        "The sale now shows '(cancel pending)'. Nothing has changed yet.",
        "Super office approves the request in their Approvals inbox. Only then is the sale marked "
        "Cancelled and the reserved stock released back to available.",
    ]))

    F.append(Spacer(1, 4))
    F.append(callout("warn", "If the system says the stock is not available", [
        "A message such as 'Only 5 available at this location - cannot reserve 10' means other "
        "sales have already reserved the rest, or the goods have not been packed yet. "
        "Check the Stock screen: the Available column is what you can sell.",
    ]))

    F.append(h2("My sales and all sales"))
    F.append(P("The Sales role sees only its own sales. Super office, Office and Logistics see "
               "every sale from every salesman."))

    F.append(PageBreak())

    # ---------------- 10. Logistics ----------------
    F.append(h1("11", "Logistics - deliveries and transfers",
                "Logistics is where goods physically move: out to customers, or between your own "
                "locations. It is also where the expiry watch lives."))

    F.append(h2("10.1 Confirming a delivery"))
    F.append(P("The Logistics page lists every Reserved sale under <b>Pending deliveries</b>. "
               "Confirming one is the moment stock truly leaves the company."))
    F.append(steps([
        "Click <b>Confirm delivery</b> next to the sale.",
        "For each line you see the available batches, <b>earliest expiry first</b>, with a "
        "suggested quantity already filled in against the oldest batches.",
        "Accept the suggestion, or change the numbers to match the cartons actually loaded.",
        "Check that each line's batch quantities add up to the line quantity, then click "
        "<b>Confirm delivery - deduct stock</b>.",
    ]))
    F.append(Spacer(1, 4))
    F.append(callout("tip", "Why the oldest batch is suggested", [
        "The system follows FEFO - First Expired, First Out. Sending the batch that expires "
        "soonest keeps your stock fresh and reduces write-offs. Only override it when there is a "
        "real reason, such as a customer requiring a longer remaining shelf life.",
    ]))
    F.append(Spacer(1, 4))
    F.append(P("If the numbers do not add up you will see 'Batch quantities for a line total 4, "
               "but the line quantity is 5.' Adjust the boxes until they match the line."))

    F.append(h2("10.2 Transferring stock between locations"))
    F.append(P("Transfers are deliberately done in two steps, so that anything lost on the way "
               "becomes visible instead of disappearing quietly."))

    F.append(h3("Step one - dispatch"))
    F.append(steps([
        "Click <b>+ New transfer</b>.",
        "Choose the <b>destination location</b>.",
        "Add a line per item: pick the stock row (it shows the item, its location and its batch) "
        "and the quantity. All lines must come from the same source location.",
        "Click <b>Dispatch transfer</b>. The stock leaves the source immediately and the transfer "
        "shows as <b>In transit</b>.",
    ]))

    F.append(h3("Step two - receive"))
    F.append(steps([
        "When the goods arrive, find the transfer in the Transfers list.",
        "For each line, enter the quantity <b>actually received</b>. It is pre-filled with the "
        "quantity sent.",
        "Click <b>Confirm receipt</b>. The received quantities land in the destination location.",
    ]))
    F.append(Spacer(1, 4))
    F.append(callout("warn", "Shortfalls are never silent", [
        "If you receive less than was sent, the difference automatically becomes a pending stock "
        "adjustment for Super office, with the transfer referenced. Super office reviews and "
        "approves it, so losses in transit are always seen and explained.",
    ]))

    F.append(h2("10.3 Expiry watch"))
    F.append(P("At the bottom of the Logistics page is a list of finished batches that expire "
               "within the warning window - 60 days by default, changeable by Super office in "
               "Settings. Use it to push older stock out first."))

    F.append(PageBreak())

    # ---------------- 11. Returns ----------------
    F.append(h1("12", "Returns - goods coming back or going back",
                "Returns are created by Office (or Super office) and always require Super office "
                "approval before any stock moves."))

    F.append(h2("The two kinds of return"))
    F.append(table(
        ["Kind", "When to use it"],
        [["Customer return", "A customer sends goods back to you."],
         ["Supplier return", "You send raw dates or materials back to a supplier."]],
        widths=[38 * mm, CONTENT_W - 38 * mm]))

    F.append(Spacer(1, 8))
    F.append(h2("Recording a return"))
    F.append(steps([
        "Open <b>Returns</b> and click <b>+ New return</b>.",
        "Choose the <b>return type</b>, then the customer or the supplier.",
        "Optionally link the <b>related sale</b> for a customer return.",
        "Choose the <b>action</b>: <b>Restock</b> puts the goods back into stock, "
        "<b>Write off</b> discards them.",
        "Choose the <b>location</b> - where restocked goods will land, or where supplier-return "
        "goods leave from.",
        "Type the <b>reason</b>, then add a line per item with the quantity and, if you know it, "
        "the batch code.",
        "Click <b>Submit for Super approval</b>.",
    ]))

    F.append(Spacer(1, 4))
    F.append(callout("info", "What happens on approval", [
        "<b>Customer return, restock</b> - the goods are added back into stock at the chosen "
        "location, under the batch you named.",
        "<b>Customer return, write off</b> - nothing re-enters stock. The record itself is the "
        "trace of what happened.",
        "<b>Supplier return</b> - the goods are removed from stock at the chosen location.",
        "Until Super office approves, the return sits as PENDING and stock is untouched.",
    ]))

    F.append(Spacer(1, 4))
    F.append(callout("tip", "Batch codes on return lines", [
        "Entering the batch code keeps traceability intact and is strongly recommended. The code "
        "is printed on the carton, for example "
        "<font name='Courier-Bold'>FIN-20260725-001</font>. If you type a code the system does "
        "not recognise, it will tell you.",
    ]))

    F.append(PageBreak())
    return F
