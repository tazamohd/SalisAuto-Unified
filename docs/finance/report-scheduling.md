# Report scheduling — open questions

The Report export screen (`app/src/screens/finance/ReportExport.tsx`, route
`/report-export`) exports a finance list to CSV on demand. The design
(`ReportExport.dc.html`) also shows a schedule (weekly, monthly) and a list of
recipients. That half is not built, because the server has nothing to run it:
no job scheduler for reports, no recipient list, and no outbound channel for a
file. These are the questions a human has to answer before it can be.

1. **Where does a scheduled run execute?** The server runs no recurring
   report job today. Is a cron-style worker beside the API acceptable, or must
   it be the hosting platform's scheduler?
2. **Who may schedule, and for whom?** Is a schedule owned by the user who
   made it (and does it stop when that user leaves), or by the branch? Which
   permission gates it — `reports:x` as export does today, or a new one?
3. **Which tenant context does a run use?** A run has no signed-in user. Under
   RLS it must still be confined to one organization and, for a branch-scoped
   owner, one branch. Is a stored principal acceptable, or must the run carry
   the schedule owner's scope at creation time?
4. **How is the file delivered?** Email needs a configured sender (the
   messaging seam has none for attachments). A download link needs storage and
   an expiry. Which, and how long may a link live?
5. **Who may receive it?** May a schedule send to an address outside the
   organization (an external accountant)? Under PDPL, a customer list in a CSV
   is personal data leaving the system: is consent or an agreement required,
   and must each send be logged?
6. **Which formats?** CSV is all the app writes. Excel and PDF need a writer
   on the server; is adding one acceptable, and does the VAT summary need a
   fixed layout matching the VAT return boxes?
7. **What happens when a run fails?** Retry, notify the owner, or both?

Until these are answered the screen offers export only and says so.
