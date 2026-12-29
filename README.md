![How much does your app REALLY cost? Example: $249.50 in sales minus $55.68 in fees and costs leaves $193.82 in monthly profit.](assets/banner.png)

# How much does your app REALLY cost?

**[Open the calculator](https://emiliojohann.com/tools/app-cost-calculator/)** · [Download the offline calculator](https://emiliojohann.com/tools/app-cost-calculator/calculator.html)

How many paying customers would it take to make $1,000 a month after fees and bills? Try your numbers for iOS, Android, both stores or the web. No account required.

To work offline, save the calculator as an HTML file and open it in your browser. It is the same standalone file as `index.html` in this repository. No installation needed. Your entries reset when you reload.

## 01 / Start with your app

Choose a platform and billing period. Enter monthly active users **including paying customers**, the number who pay, and the price per billing period. For lifetime purchases, enter new sales this month, not everyone who has ever bought the app.

In the example above, 50 customers pay $4.99 each. The calculator subtracts $37.43 in store fees at 15%, $10 for hosting and $8.25 for Apple's annual membership. That leaves **$193.82 per month** before income tax.

## 02 / Count each cost once

- **Stores:** Pick 15%, 30% or Custom for your effective rate. Apple membership is included at $99/year for iOS and both stores. Google Play registration is $25 once. Mark it paid if you already have an account.
- **Web:** Enter your processor's percentage and fixed charge per transaction. The estimate assumes the processor keeps both fees on refunds. Store commission is calculated after refunds.
- **Subscriptions:** Choose neither provider or one. [RevenueCat](https://www.revenuecat.com/pricing/) uses $2,500 in monthly tracked revenue. [Superwall](https://superwall.com/pricing) uses $10,000 in monthly paywall-attributed revenue. Above the threshold, the calculator applies 1% to the full eligible amount before refunds. Check your plan.
- **Optional settings:** Add other yearly expenses, refunds and per-user costs not already included in your monthly bills. Acquisition cost covers replacing lost subscribers or acquiring each new lifetime buyer. Count ongoing expenses for previous lifetime buyers separately.

## 03 / Read your results

Annual plans show monthly averages and annual profit. By default, annual payments arrive together. Select evenly spread renewals to compare how collection timing affects provider fees. Monthly and lifetime projections assume the same sales pace for 12 months. One-time registration is separate from recurring profit.

Break-even and profit goals show the first qualifying buyer count. The calculator keeps your current audience through today's paying count, then grows the audience at your current conversion rate. With no sales, it converts existing users first, then adds buyers only. Estimates stop at 10 million active users. A fee threshold can temporarily reverse a gain. Tap or hover over the information icon beside **Monthly profit goals** for the assumptions.

## Development

Edit `src/`, not the generated `index.html`. With Node.js, run:

```sh
node test.cjs
node build.cjs
node build.cjs --check
```

No package installation needed. The website uses a reviewed snapshot of the same calculator.

## Before you rely on an estimate

Verify fees, usage and payouts against your own statements. These estimates exclude income tax and are not financial, legal or tax advice. No warranty or guarantee of profit. [Full disclaimer](DISCLAIMER.md) · [Privacy and security](SECURITY.md) · [MIT license](LICENSE) · [Font licenses](assets/)

Made by [@emeeliojohann](https://x.com/emeeliojohann)
