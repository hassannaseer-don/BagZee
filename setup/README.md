# Order dashboard setup (one time, about 10 minutes)

1. Open https://sheets.google.com. Use your "bag.Ze orders" sheet, or create a blank one.
2. In the sheet choose Extensions, then Apps Script.
3. Delete the old code, paste all of `payment-proof.gs`, and click Save.
4. Open Project Settings (gear), scroll to Script properties, add property `ADMIN_KEY`
   with a long password of your own (10 characters or more). Never put it in GitHub.
5. Click Deploy, New deployment, Web app. "Execute as": Me. "Who has access": Anyone.
   If you already had a deployment: Deploy, Manage deployments, edit, Version: New version.
6. Allow access to Drive, Sheets and Gmail.
7. Copy the Web app URL (ends with /exec).
8. Paste it between the quotes in `docs/config.js`.
9. Upload `docs/index.html`, `docs/config.js` and `docs/admin.html` to GitHub.

Dashboard: https://hassannaseer-don.github.io/BagZee/admin.html

Test: place one order on the website, then log in to the dashboard and check it appears.

Notes
- An order is recorded when the customer taps "Send order on WhatsApp". They may still not
  send the WhatsApp message, so confirm each order before dispatch.
- The order address is public, so someone could send fake orders. Check before dispatch.
