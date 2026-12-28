![App cost calculator · Basic and Advanced](assets/banner.png)

# How much does your app really cost?

Download the repository ZIP, unzip it and open **index.html** in a browser. No installation or account. The standalone page includes the calculator, styles and fonts. No internet connection is needed for calculations.

## Start in Basic

Enter monthly active users, paying customers, price, billing period and the effective store fee. Select RevenueCat or Superwall if you use them, or both. Check the rates against your contract: the [RevenueCat](https://www.revenuecat.com/pricing/) and [Superwall](https://superwall.com/pricing) example plans apply a percentage to the full eligible amount above the free threshold, not just the excess. Superwall uses the share attributed to its paywalls. Enter fees only once. Monthly estimates are not bank payouts.

## Switch to Advanced

Add other revenue plans, refunds, annual dues, replacement costs and usage-based services. Use your own bills: the service buttons create editable rows, not live pricing quotes. Include each bundled fee or shared quota only once. For AI, use monthly calls and cost per call, or separate input and output meters. Use matching units for quantities, allowances and rates. Switching to Basic hides advanced settings without removing their effects.

Income goals convert free users first and then add paying users, with a 100,000-user cap. Growth scenarios keep the paying share constant and round half up. One-time setup costs are separate from recurring bills. Annualized profit assumes twelve identical months, not a forecast.

## Keep your own copy

Save profiles on your own device or export JSON. Read the [privacy notes](SECURITY.md) before using optional agent import. See [disclaimer](DISCLAIMER.md) and [MIT license](LICENSE). Font licenses are in `assets/`.

## Development

Edit `src/`, not the generated file. With Node.js run `node test.cjs`, `node build.cjs` and `node build.cjs --check`. No package install. The hosted and downloadable editions use the same markup, styles and JavaScript from this artifact.
