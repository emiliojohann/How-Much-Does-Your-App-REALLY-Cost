![How much does your app REALLY cost? Four examples of app economics.](assets/banner.png)

# How much does your app REALLY cost?

Can one $4.99 subscriber cost you $15? Choose **Code → Download ZIP**, unzip it and open **index.html** in your browser and tap **Try the $15 customer**. It works offline. No installation, account or API key. Download the file first; some messaging apps and GitHub previews don't run JavaScript.

## Check your app

1. Choose **Start fresh**. Enter monthly active users (not downloads), the percentage paying, monthly price and your effective store commission. The top fields start with example numbers. Replace them.
2. Open **Edit costs & free tiers**. Each row represents one bill or meter. Enter recurring fees even at zero users, including any retained storage. Annual dues are divided by 12. One-time setup stays separate. Remove irrelevant rows. Confirm every prefilled zero, especially usage. Clear any uncertain value to mark it unknown.
3. For AI, use a measured blended cost per request or separate rows for input and output tokens. Match the billing unit: for prices per million tokens, enter monthly tokens per person divided by a million. Don't include both methods. Count a bundled base fee and each shared quota only once. Add other services as needed.
4. Try heavy paid usage, then heavy free usage. Each setting multiplies **all** per-person units for that group by 2 (light halves them). For a change to only one service, leave both at typical and edit that row instead. Compare the next threshold and the monthly bill.

## Optional agent import

Use **Let my AI agent help** to copy the prompt. Only share sanitized files with a trusted read-only agent; cloud models may receive your data. Keep keys, logs and customer records out. Never paste source here. Check the suggested numbers against your actual bills. Only paste the JSON array, for example:

```json
[["Hosting",10,0,0,0,0,0],["AI requests",0,0,0.01,10,150,0],["Storage GB",0,10,null,0.01,0.05,0]]
```

Fields: name, monthly base USD, included units, USD per additional unit, typical free-user units/month, typical subscriber units/month, additional flat USD above the allowance. `null` means unknown, not free. Import replaces service rows, resets usage to typical and blanks annual and setup charges. Check all remaining inputs. No changes persist on reload.

## Reading the estimate

- Subscribers = nearest whole person, half up. A subscriber replaces a free user. Gross less one commission gives net sales. Monthly profit = net sales less recurring costs. Model rounds gross, total commission and aggregate operating bill to cents. Actual transaction rounding may differ.
- Each service costs base + excess units times rate + one plan jump only if total units exceed the allowance. If a paid plan includes extra units, split the upgrade and later overage into two rows with different thresholds. The next threshold shows the first new crossing up to 100,000 users, not all simultaneous crossings.
- Break-even tries whole subscriber counts at fixed audience size, starting at zero. A later upgrade can erase profit. Out of reach means no mix covers the modeled bill. A missing recurring value blocks totals. A missing one-time fee does not.
- Demo: 1,000 users at 5% paying $4.99, 15% commission. Net $212.07, bill $189.79, profit $22.28. Break-even: 43 subscribers. Zero users still cost $18.25. The AI-only example assumes 50 calls daily for 30 days at $0.01, no fees or overhead: $15 cost, $10.01 loss.

## Sources and limits

Checked December 26, 2026. US examples: [Apple Developer Program](https://developer.apple.com/programs/enroll/) $99 annually, [Google Play](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) $25 once. Allocate only your app's share. The 15% example is conditional: [Apple](https://developer.apple.com/app-store/small-business-program/) and [Google](https://support.google.com/googleplay/android-developer/answer/112622?hl=en). All service rates and usage in the demo are invented examples, not vendor quotes. Verify plans, taxes, refunds, churn, labor, regional fees and billing periods separately. This is an estimate, not financial advice.

Optional developer checks: `node test.cjs` with Node 22. No packages. The calculator itself needs only the HTML file.

Made with ❤️ by [@emeeliojohann](https://x.com/emeeliojohann) · [Privacy](SECURITY.md) · [MIT license](LICENSE) · [Outfit font license](FONT-LICENSE.txt)

## [Disclaimer](DISCLAIMER.md)

How Much Does Your App REALLY Cost? and its estimates are provided "as is" for informational purposes only, without warranties of any kind. Example rates are illustrative. AI suggestions and estimates can be wrong, incomplete or outdated. This is not financial, tax or legal advice, a vendor quote or a guarantee of profitability.

You are responsible for verifying pricing, usage, fees and terms before making decisions. To the fullest extent permitted by law, Emilio Johann and the contributors disclaim liability for claims, losses or damages arising from use of or reliance on this tool, including errors, omissions, unexpected charges, data loss and lost revenue. Nothing here excludes liability that cannot legally be excluded.
