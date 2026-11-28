"""Sections 18-21: traceability, troubleshooting, role routines, glossary."""

from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Spacer

from guide_frame import h1, h2, h3
from guide_style import CONTENT_W, P, bullets, callout, steps, table


def build():
    F = []

    # ---------------- 17. Batch codes ----------------
    F.append(h1("18", "Batch codes and traceability explained",
                "Every carton of dates in the system belongs to a batch, and every batch knows "
                "which batch it came from. This is what lets you answer, in one click, where any "
                "master carton originally came from."))

    F.append(h2("Reading a batch code"))
    F.append(P("Codes are generated automatically in the form "
               "<font name='Courier-Bold'>PREFIX-YYYYMMDD-NNN</font>: the kind of batch, the date "
               "it was created, and a sequence number for that day."))
    F.append(table(
        ["Prefix", "Kind of batch", "Created by", "Example"],
        [["RAW", "Raw dates as received", "A raw purchase", "RAW-20260725-001"],
         ["SRT", "A sorted grade", "A sorting entry", "SRT-20260725-001"],
         ["FIN", "Finished product", "A packing entry", "FIN-20260725-001"]],
        widths=[20 * mm, 45 * mm, 42 * mm, CONTENT_W - 107 * mm]))

    F.append(Spacer(1, 10))
    F.append(h2("The traceability chain"))
    F.append(P("Each step links backwards to the step before it:"))
    F.append(table(
        ["Link", "What it records"],
        [["Finished batch -> sorted batch",
          "Created when Packing consumes a sorted batch to produce master cartons."],
         ["Sorted batch -> raw batch",
          "Created when Sorting consumes a raw batch to produce sorted grades."],
         ["Raw batch -> supplier",
          "Stored on the raw purchase, together with the receive date and location."]],
        widths=[58 * mm, CONTENT_W - 58 * mm]))

    F.append(Spacer(1, 8))
    F.append(callout("info", "What this gives you in practice", [
        "A customer complains about a specific master carton. You read the FIN code from the "
        "carton, type it into <b>Reports -> Traceability lookup</b>, and immediately see the "
        "sorted batch, the raw batch, and the farm that supplied it - along with production and "
        "expiry dates. The same lookup produces the evidence needed for recalls and export "
        "paperwork.",
    ]))

    F.append(h2("FEFO - First Expired, First Out"))
    F.append(P("Wherever the system suggests a batch, it offers the one that expires soonest, "
               "and where there is no expiry, the oldest. You will see this on the sorting screen "
               "(oldest raw batch first), the packing screen (oldest sorted batch first) and the "
               "delivery screen (earliest expiry pre-filled). Following the suggestion keeps "
               "stock rotating and minimises write-offs."))

    F.append(PageBreak())

    # ---------------- 18. Troubleshooting ----------------
    F.append(h1("19", "Troubleshooting and common messages",
                "The system refuses to save anything that would leave the records inconsistent. "
                "When that happens it explains why in a red box at the top of the form. "
                "Here is what each message means and what to do."))

    F.append(table(
        ["Message", "What it means", "What to do"],
        [["Invalid username or password",
          "The username or password is wrong.",
          "Re-type carefully; check caps lock. Ask Super office to reset if needed."],
         ["Too many failed attempts. Try again in 15 minutes",
          "Five wrong passwords in a row locked the account.",
          "Wait 15 minutes, or ask Super office to reset the password."],
         ["Insufficient stock: movement of -40 would leave -5 on hand",
          "The quantity being consumed is more than that batch and location actually holds.",
          "Check the Stock screen for the real figure. Record the missing receipt or purchase first."],
         ["Only 5 available at this location - cannot reserve 10",
          "Other sales have already reserved the rest, or the goods are not packed yet.",
          "Sell what the Available column shows, or pack more first."],
         ["Outputs (1100 kg) exceed raw input (1000 kg)",
          "A sorting entry claims more sorted dates than raw dates went in.",
          "Correct the carton counts. You cannot get more out than you put in."],
         ["Output exceeds sorted input - check quantities",
          "A packing entry claims more product weight than the sorted cartons contained.",
          "Check master cartons produced and cartons used against the model's box weight."],
         ["This model consumes a different sorted date type",
          "The chosen sorted batch is not the grade the product model expects.",
          "Pick a batch of the correct grade, or check the model's settings in the catalog."],
         ["Batch quantities for a line total 4, but the line quantity is 5",
          "On the delivery screen, the batch boxes do not add up to the line.",
          "Adjust the quantities until they match exactly."],
         ["Unknown batch code: FIN-20260725-999",
          "A batch code typed on a return line does not exist.",
          "Copy the code exactly as printed on the carton."],
         ["A cancellation request is already pending",
          "Somebody already asked to cancel this sale.",
          "Wait for Super office to decide; do not raise a second request."],
         ["Payroll for 2026-07 was already run",
          "That month has been processed once already.",
          "Open the existing run instead. Each month runs only once."],
         ["Agency workers need an agent",
          "An agency worker was added without naming the agent.",
          "Select the agent, or add the agent first under HR -> Agents."],
         ["Only Super office can perform this action",
          "The role does not have rights for that action.",
          "Ask Super office to do it, or to review your role."]],
        widths=[52 * mm, 55 * mm, CONTENT_W - 107 * mm]))

    F.append(Spacer(1, 8))
    F.append(h2("General advice"))
    F.extend(bullets([
        "<b>A number looks wrong.</b> Run a stock count for that location and family. The "
        "variance becomes an adjustment that Super office approves, and the correction is recorded.",
        "<b>Somebody recorded the wrong quantity.</b> Do not try to compensate with a fake "
        "purchase or sale. Raise the correction through a stock count or a return so the reason "
        "is on record.",
        "<b>A screen is missing from the dashboard.</b> That module is not part of your role. "
        "Check section 4, then ask Super office if you believe your role is wrong.",
        "<b>The page seems out of date.</b> Refresh the browser. The system always reads live "
        "data from the server.",
    ]))

    F.append(PageBreak())

    # ---------------- 19. Daily routine by role ----------------
    F.append(h1("20", "Daily routine by role - quick reference",
                "One page per role, to print and pin up next to the workstation."))

    def routine(role, tasks, watch):
        out = [h2(role)]
        out.append(P("<b>Every day</b>"))
        out.extend(bullets(tasks))
        out.append(Spacer(1, 3))
        out.append(P(f"<b>Watch out for:</b> {watch}"))
        out.append(Spacer(1, 6))
        return out

    F.extend(routine("Purchasing", [
        "Record every raw delivery as it arrives: supplier, type, cartons, date, location.",
        "Record every packaging materials receipt.",
        "Check the Low stock panel and plan purchases from it.",
    ], "if a new date variety or material arrives, ask Super office to add it to the catalog first."))

    F.extend(routine("Sorting", [
        "Record each sorting run as it finishes, using the oldest raw batch offered.",
        "Enter one output row per grade produced, in whole 20 kg cartons.",
        "Glance at the yield percentage - a sudden drop usually means a counting error.",
    ], "outputs can never exceed the raw input; the system will refuse the entry."))

    F.extend(routine("Packing", [
        "Record each production run: model, sorted batch, cartons used, master cartons produced.",
        "Add any packaging spoiled beyond the recipe under damaged materials.",
        "Check the waste figure and that the expiry date filled in correctly.",
    ], "if materials run out mid-run, the entry is refused until the receipt is recorded."))

    F.extend(routine("Sales", [
        "Register each order: customer, salesman, source location, lines with quantity and price.",
        "Add new customers directly on the sale screen.",
        "Check My sales to see which orders are still waiting for delivery.",
    ], "sell only what the Available column shows; reserved stock belongs to another order."))

    F.extend(routine("Logistics", [
        "Work through Pending deliveries and confirm each one, accepting the FEFO batch suggestion.",
        "Dispatch and receive transfers between locations.",
        "Check the Expiry watch and push older batches out first.",
        "Run stock counts on a regular cycle.",
    ], "always enter the quantity actually received on a transfer - shortfalls go to Super office."))

    F.extend(routine("Office", [
        "Review the day's activity across the modules; everything is visible to you.",
        "Record customer and supplier returns as they arise.",
        "Use the reports for management figures.",
    ], "returns do not move stock until Super office approves them."))

    F.extend(routine("HR", [
        "Mark attendance for every active worker, with overtime hours.",
        "Add new workers and agents as they join (Super office approves).",
        "Run payroll once at the end of each month.",
    ], "same-day corrections are free; changing an earlier day needs Super office approval."))

    F.extend(routine("Super office", [
        "Clear the Approvals inbox - nothing changes until you decide.",
        "Check the alerts: low stock, expiry, reserved sales awaiting delivery.",
        "Review flagged packing runs and stock count variances.",
        "Keep the catalog and settings current; manage user accounts.",
        "Look through the audit log periodically, not only when something looks wrong.",
    ], "you are the only role that can approve; requests wait until you act."))

    F.append(PageBreak())

    # ---------------- 20. Glossary ----------------
    F.append(h1("21", "Glossary"))
    F.append(table(
        ["Term", "Meaning"],
        [["Available", "On hand minus reserved. What can still be sold."],
         ["Batch", "A group of goods created by one event, carrying its own code and history."],
         ["BOM (bill of materials)", "The list of packaging materials a product model consumes, "
                                     "per box or per master carton."],
         ["Bulk sale", "Selling sorted dates directly in 20 kg cartons, without packing them."],
         ["FEFO", "First Expired, First Out. The rule of shipping the soonest-expiring batch first."],
         ["Finished batch (FIN)", "Master cartons created by one packing entry."],
         ["In transit", "Stock that has left the source location on a transfer but has not yet "
                        "been confirmed as received."],
         ["Master carton", "The outer carton of finished product; the unit finished goods are counted in."],
         ["Minimum stock level", "The level at or below which an item triggers a low-stock alert."],
         ["On hand", "The quantity physically present at a location."],
         ["Posted", "Recorded and already in effect. New records post immediately."],
         ["Raw batch (RAW)", "Cartons of raw dates created by one purchase, tied to a supplier."],
         ["Reserved", "Promised to a customer on a sale that has not yet been delivered."],
         ["Shelf life", "Months from production to expiry, set on the product model."],
         ["Sorted batch (SRT)", "Cartons of one graded output created by one sorting entry."],
         ["Sorting loss", "Raw kilograms in minus sorted kilograms out on a sorting entry."],
         ["Stock movement", "A permanent record of one change to stock, always tied to a document."],
         ["Variance", "The difference between a counted quantity and the system's book quantity."],
         ["Waste (packing)", "Sorted kilograms in minus the product kilograms that ended up in boxes."],
         ["Yield %", "The share of raw weight that became sorted product."]],
        widths=[42 * mm, CONTENT_W - 42 * mm]))

    F.append(Spacer(1, 14))
    F.append(callout("rule", "Remember the two rules", [
        "<b>New records take effect immediately</b> - work is never blocked waiting for a signature.",
        "<b>Changing an existing record needs Super office approval</b> - so every correction has "
        "a name, a time and a reason attached to it.",
    ]))

    return F
