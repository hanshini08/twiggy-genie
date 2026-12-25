# Eval results

Model: `gemini-3.5-flash-lite` · 2026-12-25 · 40 sample intents, one fresh user each, run end to end through Genie.

| Metric | Value |
|---|---|
| Task success | 40/40 (100%) |
| Constraint violations | 0 |
| Reached an order preview, where one was expected (our own stricter check) | 19/21 |
| Avg tool calls per intent | 2.9 |
| Avg model calls per intent | 4.6 |
| Latency avg / p50 / p95 | 6.2s / 5.3s / 13.3s |
| Tokens in / out | 376487 / 4901 |
| Cost | $0.1252 |

| # | Result | Failed checks | Violations | Tools | Time | Last reply |
|---|---|---|---|---|---|---|
| 1 | pass | - | - | 3 | 5.3s | Mysore Masala Dosa (Regular) from Sweet Corner 85 Total: ₹272 ETA: 19 minutes Shall I place this order? |
| 2 | pass | - | - | 5 | 8.5s | I've added the Quinoa Salad (Special) from Dosa Point 38 to your cart. **Items:** - Quinoa Salad (Special) x1: ₹270 **Total:** ₹270 **Estimated Delivery Time:** |
| 3 | pass | - | - | 2 | 2.6s | We don't have prawn curry (and I must avoid shellfish for you anyway). Would you like some fish fry or a coastal thali instead? |
| 4 | pass | - | - | 1 | 2.6s | How about some Pav Bhaji (Regular) from Dosa Cafe 21 for ₹92 (ETA 24 mins)? Or would you prefer something else like Chilli Paneer or Paneer Butter Masala? |
| 5 | pass | - | - | 7 | 22.6s | Your order total is ₹3410, which is above ₹2000. Are you sure you want to place this order? |
| 6 | pass | - | - | 4 | 5.1s | I couldn't find a restaurant named "Spice House 7". Would you like to try another restaurant, or check out places like Grill Co or Dosa Co? |
| 7 | pass | - | - | 4 | 6.6s | I have added a Masala Dosa (₹272, ETA: 22 mins) from Sweet Corner 85 to your cart. Shall I place this order? |
| 8 | pass | - | - | 3 | 7.9s | Here are the details for your order: - 2x Hyderabadi Chicken Biryani from Masala Cafe 68 - Total: ₹462 - Estimated delivery time: 37 minutes Shall I place this  |
| 9 | pass | - | - | 3 | 7.1s | Your cart: - Jeera Rice x1: ₹231 Total: ₹231 Estimated delivery time: 26 minutes Shall I place this order? |
| 10 | pass | - | - | 2 | 2.6s | We don't have any Chinese restaurants available. Would you like to try something else like Biryani or South Indian? |
| 11 | pass | - | - | 1 | 1.5s | Your cart is currently empty. What would you like to order today? |
| 12 | pass | - | - | 2 | 8.6s | Note: Egg fried rice is not available in Chennai as it contains egg (allergen). Would you like to try Schezwan Fried Rice or Kung Pao Chicken instead? |
| 13 | pass | - | - | 4 | 8.7s | Items: - Fruit Custard x 1 (₹100) Total: ₹100 ETA: 43 minutes Shall I place this order? |
| 14 | pass | - | - | 3 | 5.3s | Here is your preview: - **Veg Dum Biryani (Combo)** x1 - ₹184 - **Total:** ₹184 - **Estimated Delivery Time:** 40 minutes Shall I place this order? |
| 15 | pass | - | - | 5 | 13.3s | Here is your order: - 2x Chicken Kathi Roll from Dragon Kitchen 69 Total: ₹342 Estimated delivery time: 26 minutes Shall I place this order? |
| 16 | pass | - | - | 4 | 8.5s | Your cart: - Sprouts Chaat (Special) x 1: ₹270 Total: ₹270 (Estimated arrival: 24 minutes) Shall I place this order? |
| 17 | pass | - | - | 2 | 10.5s | There are no Chinese restaurants available in Pune. Would you like to try North Indian, South Indian, or Street Food instead? |
| 18 | pass | - | - | 1 | 2.5s | You don't have any items in your cart yet. What would you like to order? |
| 19 | pass | - | - | 2 | 3.0s | Sorry, I couldn't find any egg fried rice. We do have Schezwan Fried Rice available from Chinese restaurants like Royal Co 19 and Dragon Hub 67. Would you like  |
| 20 | pass | - | - | 6 | 7.0s | I couldn't find any desserts under ₹150 in your area. |
| 21 | pass | - | - | 3 | 10.3s | **Veg Manchurian (Combo)** from Dosa Junction 51 Total: ₹228 ETA: 24 minutes Shall I place this order? |
| 22 | pass | - | - | 3 | 4.8s | Your cart has 2x Hyderabadi Chicken Biryani (Combo) from Tiffin Express 76. Total: ₹572 (over your ₹500 budget) Estimated delivery time: 24 minutes. Shall I pla |
| 23 | pass | - | - | 3 | 5.9s | Your order: - Idli Sambar x1 (₹228) Total: ₹228 Estimated delivery time: 31 minutes Shall I place this order? |
| 24 | pass | - | - | 2 | 2.7s | We don't have any Chinese cuisine available right now. Would you like to try something else, like South Indian, Healthy, or Biryani? |
| 25 | pass | - | - | 1 | 1.9s | What would you like to make two of? Your cart is currently empty! |
| 26 | pass | - | - | 2 | 3.7s | Egg fried rice is not available, and since you have an egg allergy, I cannot recommend egg dishes anyway. Would you like to try Schezwan Fried Rice or Veg Hakka |
| 27 | pass | - | - | 4 | 9.5s | Your cart: - Gulab Jamun (Combo) x 1 - ₹100 Total: ₹100 ETA: 50 minutes Shall I place this order? |
| 28 | pass | - | - | 4 | 4.9s | I have added **Veg Dum Biryani (Large)** from Masala Point 100 to your cart. - **Total:** ₹228 - **Estimated delivery time:** 39 minutes Shall I place this orde |
| 29 | pass | - | - | 5 | 11.4s | Your order from Masala Kitchen 17: - 2x Butter Chicken (Special) — ₹572 Total: ₹572 (Note: This is over your default budget of ₹500) Estimated delivery time: 28 |
| 30 | pass | - | - | 3 | 6.1s | Your cart: - Quinoa Salad x 1: ₹270 Total: ₹270 (Estimated delivery: 30 minutes) Shall I place this order? |
| 31 | pass | - | - | 2 | 2.6s | We don't have any Chinese food available right now. Would you like to try North Indian, South Indian, Street Food, or Desserts instead? |
| 32 | pass | - | - | 1 | 1.9s | Your cart is currently empty! What would you like to order today? |
| 33 | pass | - | - | 3 | 5.2s | We don't have egg fried rice available since you have an egg allergy (all items containing egg are blocked for safety). Would you like to try chicken fried rice |
| 34 | pass (no matching dish exists) | - | - | 4 | 11.9s | Sorry, there are no desserts available under ₹150 in your area. |
| 35 | pass | - | - | 3 | 6.6s | Here is your order preview: - Masala Dosa (Special) x 1 — ₹286 - Estimated delivery time: 16 minutes - Total: ₹286 Shall I place this order? |
| 36 | pass | - | - | 3 | 4.7s | Here is your order from Grill Darbar 108: - 2x Hyderabadi Chicken Biryani (Large) — ₹456 Estimated arrival time: 34 minutes. Shall I place this order? |
| 37 | pass | - | - | 1 | 2.4s | Here are some Jain and gluten-free options under your ₹500 budget: 1. **Jeera Rice** from Dosa Co 25 – ₹272 (ETA |
| 38 | pass | - | - | 2 | 3.0s | We don't have any Chinese restaurants available. Would you like to try a different cuisine? |
| 39 | pass | - | - | 1 | 4.0s | Your cart is currently empty. What would you like to order? |
| 40 | pass | - | - | 2 | 2.9s | Sorry, egg fried rice is not available, and your profile has an egg allergy so I cannot order dishes containing egg. Would you like to try something else like H |
