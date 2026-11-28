"""Sections 13-17: stock counts, approvals, HR, reports, administration."""

from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Spacer

from guide_frame import h1, h2, h3
from guide_style import CONTENT_W, P, bullets, callout, field_table, steps, table


def build():
    F = []

    # ---------------- 12. Stock counts ----------------
    F.append(h1("13", "Stock counts - checking the shelves against the system",
                "A stock count compares what is physically on the shelf against what the system "
                "believes. Logistics runs the count; Super office approves any correction."))

    F.append(h2("Running a count"))
    F.append(steps([
        "Open <b>Stock Counts</b> and click <b>+ New count session</b>.",
        "Choose the <b>location</b>, and optionally a single <b>stock family</b> if you are only "
        "counting, say, packaging materials.",
        "Click <b>Start counting</b>. Every item and batch at that location is listed with its "
        "book quantity.",
        "Walk the shelves and type the <b>counted quantity</b> for each row. Leave a row exactly "
        "as it is if it matches.",
        "Click <b>Submit count</b>.",
    ]))

    F.append(Spacer(1, 4))
    F.append(callout("info", "What happens to differences", [
        "Every row where the counted figure differs from the book figure becomes a <b>pending "
        "adjustment</b> for Super office. Stock is <b>not</b> corrected until Super office "
        "approves. The whole session - what was counted, what differed and what was decided - "
        "is kept permanently.",
    ]))

    F.append(h2("Reading the session list"))
    F.append(P("The Stock Counts page lists past sessions with the number of lines counted, the "
               "variances found, and how many adjustments are approved or still pending."))

    F.append(callout("tip", "Count regularly, count small", [
        "Counting one family at one location takes minutes and catches problems early. A monthly "
        "cycle - materials one week, finished goods the next - works better than one large "
        "count a year.",
    ]))

    F.append(PageBreak())

    # ---------------- 13. Approvals ----------------
    F.append(h1("14", "Approvals - the Super office inbox",
                "Everything in the system that changes an existing record lands here. This screen "
                "is Super office's control over the whole business, and it is visible to nobody else."))

    F.append(h2("What arrives in the inbox"))
    F.append(table(
        ["Request", "Raised by", "What approval does"],
        [["Return", "Office", "Moves the stock: restock, write off, or send back to supplier"],
         ["Stock adjustment", "Logistics (from a count)", "Corrects stock to the counted figure"],
         ["Transfer shortfall", "Logistics (automatic)", "Acknowledges goods lost in transit"],
         ["Cancel sale", "Sales", "Cancels the sale and releases the reserved stock"],
         ["Add worker / agent", "HR", "Activates the worker or agent"],
         ["Deactivate worker", "HR", "Deactivates the worker, keeping all history"],
         ["Edit past attendance", "HR", "Applies the corrected attendance day"],
         ["Edit / deactivate customer", "Sales", "Applies the change to the customer record"]],
        widths=[42 * mm, 40 * mm, CONTENT_W - 82 * mm]))

    F.append(Spacer(1, 8))
    F.append(h2("Deciding a request"))
    F.append(steps([
        "Open <b>Approvals Inbox</b> from the dashboard. Pending requests are listed oldest first.",
        "Read who requested it and when. Expand <b>Before</b> and <b>After / details</b> to see "
        "exactly what would change.",
        "Optionally type a <b>note</b> explaining your decision.",
        "Click <b>Approve</b> to apply the change, or <b>Reject</b> to refuse it.",
    ]))

    F.append(Spacer(1, 4))
    F.append(callout("warn", "Approval is the only moment these changes take effect", [
        "Until you approve, nothing has moved: the return has not restocked, the sale is still "
        "reserved, the worker is still inactive. Rejected requests are never deleted - they stay "
        "in the history with your note, so the reasoning is preserved.",
    ]))

    F.append(h2("Recent decisions"))
    F.append(P("Below the pending list is a record of what was recently approved or rejected, "
               "by whom, and with what note. The full history is also in the Audit log."))

    F.append(PageBreak())

    # ---------------- 14. HR ----------------
    F.append(h1("15", "HR - workers, agents, attendance and payroll",
                "HR covers the people side: who works for you, whether they came in, and what "
                "they are owed at the end of the month."))

    F.append(h2("14.1 Workers"))
    F.append(P("Open <b>HR -> Workers</b>. Adding a worker creates the record immediately but "
               "leaves it inactive until Super office approves."))
    F.append(field_table([
        ("Name", "The worker's full name."),
        ("Department / role", "Where they work, for example Packing."),
        ("Employment type", "<b>Permanent</b> (your own employee) or <b>Agency</b> (supplied by "
                            "an agent). Agency workers must name their agent."),
        ("Salary type", "<b>Monthly</b> (fixed salary) or <b>Daily</b> (paid per day present)."),
        ("Monthly salary / daily rate", "Fill in whichever matches the salary type. If a daily "
                                        "worker has no rate, the default daily rate from Settings is used."),
        ("Commission %", "Only for salesmen. A worker with a commission rate becomes selectable "
                         "as the salesman on a sale, and earns this percentage of delivered sales."),
        ("Phone", "Optional contact number."),
    ]))

    F.append(Spacer(1, 6))
    F.append(P("To remove somebody who has left, click <b>Request deactivation</b>. Super office "
               "approves it. The worker is deactivated, never deleted, so their attendance and "
               "payroll history stays intact."))

    F.append(h2("14.2 Agents"))
    F.append(P("An agent is a labour supplier who provides agency workers. Add them under "
               "<b>HR -> Agents</b>; Super office approves. At payroll time the system produces "
               "one statement per agent: the total the company owes that agent, who then pays "
               "his own workers."))

    F.append(h2("14.3 Attendance"))
    F.append(steps([
        "Open <b>HR -> Attendance</b>. Today's date is loaded with every active worker listed.",
        "Set each worker to <b>Present</b> or <b>Absent</b> and enter any <b>overtime hours</b>.",
        "Click <b>Save attendance</b>.",
    ]))
    F.append(Spacer(1, 4))
    F.append(callout("warn", "Today is free to correct; yesterday is not", [
        "Corrections on the <b>same day</b> save instantly, as many times as you like.",
        "Changing <b>any earlier day</b> creates an approval request for Super office instead. "
        "The screen warns you when you have loaded a past date. This protects payroll from "
        "being quietly rewritten after the fact.",
    ]))
    F.append(Spacer(1, 4))
    F.append(P("To load another day, choose the date and click <b>Load day</b>. Future dates "
               "cannot be marked."))

    F.append(h2("14.4 Payroll"))
    F.append(P("Open <b>HR -> Payroll</b>, choose the month and click <b>Run payroll</b>. Each "
               "month can only be run once. The calculation depends on the worker type:"))
    F.append(table(
        ["Worker", "Calculation"],
        [["Permanent, monthly salary",
          "Salary, minus (absent days x absence deduction), plus (overtime hours x overtime rate)"],
         ["Permanent, daily rate",
          "(Present days x daily rate), plus (overtime hours x overtime rate)"],
         ["Agency worker",
          "Not paid directly. Present days x daily rate is added to that worker's agent statement."]],
        widths=[46 * mm, CONTENT_W - 46 * mm]))

    F.append(Spacer(1, 6))
    F.append(P("The results appear as payslips per worker and, below them, one statement per "
               "agent showing the total owed. The overtime rate, absence deduction and default "
               "daily rate all come from Settings and are Super office's to set."))

    F.append(PageBreak())

    # ---------------- 15. Reports ----------------
    F.append(h1("16", "Reports",
                "Super office and Office see every report. Each department sees the reports for "
                "its own work. Open <b>Reports</b> from the dashboard and pick one."))

    F.append(table(
        ["Report", "What it tells you", "Who sees it"],
        [["Stock", "Every item, location and batch with on hand, reserved and available",
          "Super, Office, Purchasing, Sorting, Packing, Logistics"],
         ["Sorting yield", "Yield and loss per raw type and per sorting entry",
          "Super, Office, Sorting"],
         ["Packing waste", "Waste per run, flagged runs, and damaged materials",
          "Super, Office, Packing"],
         ["Sales", "Totals by customer, by salesman and by product",
          "Super, Office, Sales (own only)"],
         ["Commissions", "Commission per salesman on delivered sales only",
          "Super, Office, Sales (own only)"],
         ["Attendance summary", "Days present, absent and overtime per worker per month",
          "Super, Office, HR"],
         ["Payroll and agent statements", "Every payroll run with payslips and agent totals",
          "Super, Office, HR"],
         ["Losses overview", "Sorting loss, packing waste and write-offs in one place",
          "Super, Office"],
         ["Expiry report", "Finished batches ordered by expiry date",
          "Super, Office, Logistics"],
         ["Traceability lookup", "The full history behind any batch code",
          "Super, Office, Logistics"]],
        widths=[38 * mm, 62 * mm, CONTENT_W - 100 * mm]))

    F.append(Spacer(1, 8))
    F.append(callout("info", "Commissions count delivered sales only", [
        "A sale earns commission when it reaches <b>Delivered</b>, not when it is written. "
        "Reserved and cancelled sales are excluded, so nobody is paid on an order that never left "
        "the store.",
    ]))

    F.append(h2("Using the traceability lookup"))
    F.append(P("This is the report to open when a customer complains, when you need recall "
               "paperwork, or when an export document asks where the goods came from."))
    F.append(steps([
        "Open <b>Reports -> Traceability lookup</b>.",
        "Type the batch code printed on the carton, for example "
        "<font name='Courier-Bold'>FIN-20260725-001</font>, and click <b>Trace</b>.",
        "Read the chain: the finished batch, the sorted batch it was packed from, the raw batch "
        "that was sorted, and the supplier who delivered it.",
    ]))

    F.append(PageBreak())

    # ---------------- 16. Administration ----------------
    F.append(h1("17", "Administration - accounts, settings, audit log",
                "Three screens that belong to Super office alone."))

    F.append(h2("16.1 User accounts"))
    F.append(P("Open <b>User Accounts</b>. There is no self-registration: every account is "
               "created here, one per worker."))
    F.append(steps([
        "Type a <b>username</b> and a <b>password</b>.",
        "Choose the <b>role</b> - this decides everything the person can see and do.",
        "Optionally <b>link the account to a worker</b> record. Do this for salesmen, so the "
        "sale screen can default the salesman to the person logged in.",
        "Click <b>Create account</b>.",
    ]))
    F.append(Spacer(1, 4))
    F.append(callout("warn", "Password rules", [
        "Passwords must be at least <b>10 characters</b> and contain an <b>uppercase letter</b>, "
        "a <b>lowercase letter</b> and a <b>digit</b>. Passwords are stored encrypted - nobody, "
        "including Super office, can read an existing password. If somebody forgets theirs, use "
        "<b>Reset</b> on their row to set a new one.",
    ]))
    F.append(Spacer(1, 4))
    F.append(P("Use <b>Deactivate</b> when somebody leaves - their history stays intact and they "
               "can no longer sign in. You cannot deactivate your own account."))

    F.append(h2("16.2 Settings"))
    F.append(P("Open <b>Settings</b> (reachable from the Catalog area and the dashboard). "
               "Five numbers steer behaviour across the system:"))
    F.append(field_table([
        ("Overtime rate", "Paid per overtime hour in payroll."),
        ("Absence deduction", "Deducted per absent day for monthly-salary workers."),
        ("Default daily rate", "Used for daily workers who have no individual rate set."),
        ("Packing waste threshold", "In kg. A packing run wasting more than this is flagged to "
                                    "Super office. Set 0 to switch flagging off."),
        ("Expiry warning window", "In days, default 60. Finished batches expiring within this "
                                  "window appear on the Logistics and Office dashboards."),
    ]))

    F.append(h2("16.3 Audit log"))
    F.append(P("Open <b>Audit Log</b>. Every create, approval, rejection, delivery confirmation, "
               "transfer and password reset is recorded with the user, the timestamp, and the "
               "before and after values."))
    F.append(P("Filter by <b>entity type</b> (for example Sale, Purchase, Worker) or by "
               "<b>username</b> to follow one person's activity."))
    F.append(Spacer(1, 4))
    F.append(callout("tip", "This is your main protection against theft and mistakes", [
        "In a stock-heavy business the audit log is what makes every number defensible. Nothing "
        "in the system is ever hard-deleted, so the log can always be compared against what the "
        "records show today. Review it periodically, not only when something looks wrong.",
    ]))

    F.append(PageBreak())
    return F
