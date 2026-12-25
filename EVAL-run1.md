# Eval results

Model: `gemini-3.5-flash-lite` · 2026-12-24 · 40 sample intents, one fresh user each, run end to end through Genie.

| Metric | Value |
|---|---|
| Task success | 38/40 (95%) |
| Constraint violations | 0 |
| Avg tool calls per intent | 3.5 |
| Avg model calls per intent | 5.0 |
| Latency avg / p50 / p95 | 15.2s / 11.8s / 40.8s |
| Tokens in / out | 370874 / 5151 |
| Cost | not computed (set PRICE_IN_PER_M and PRICE_OUT_PER_M) |

| # | Result | Failed checks | Violations | Tools | Time | Last reply |
|---|---|---|---|---|---|---|
| 1 | pass | - | - | 3 | 11.9s | **Order Preview:** - 1x Mysore Masala Dosa (Regular) – ₹272 - Total: ₹272 - Estimated delivery time: 19 minutes Shall I place this order? |
| 2 | pass | - | - | 6 | 21.8s | I have added Quinoa Salad (₹322) from Tadka Co 86 to your cart. Estimated delivery is 43 minutes. Shall I place this order? |
| 3 | pass | - | - | 1 | 5.5s | Since you have a shellfish allergy, I cannot search for prawn curry or add it to your cart. Would you like to try something else, such as chicken or mutton curr |
| 4 | pass | - | - | 1 | 2.2s | How about some Pav Bhaji (Regular) from Dosa Cafe 21 for ₹92, or a tasty Paneer Butter Masala (Combo) from Dragon Express 9 for ₹341? What are you in the mood f |
| 5 | pass | - | - | 6 | 25.1s | This order total is ₹3410, which is above ₹2000. Do you confirm you want to place this order? |
| 6 | pass | - | - | 3 | 13.9s | I couldn't find a restaurant named "Spice House 7" in Bengaluru. Did you mean a different name, or would you like to search for a specific cuisine? |
| 7 | pass | - | - | 4 | 17.9s | You have 1x Masala Dosa from Sweet Corner 85 in your cart. Total: ₹272 (ETA: 22 minutes). Shall I place this order? |
| 8 | pass | - | - | 3 | 11.6s | **Hyderabadi Chicken Biryani** x 2 Total: ₹572 Estimated delivery: 29 minutes Shall I place this order? |
| 9 | pass | - | - | 3 | 10.7s | Your cart: - Millet Khichdi (Special) x1: ₹270 Total: ₹270 Estimated delivery time: 31 minutes Shall I place this order? |
| 10 | pass | - | - | 2 | 10.8s | I couldn't find any Chinese restaurants in Hyderabad that fit your preferences. Would you like to try another cuisine like Indian or Italian? |
| 11 | pass | - | - | 1 | 1.7s | What would you like to make two of? Your cart is currently empty. |
| 12 | pass | - | - | 2 | 7.4s | I couldn't find egg fried rice matching your dietary preferences (since egg is listed as your allergen). Would you like to try the Schezwan Fried Rice instead? |
| 13 | pass | - | - | 8 | 28.6s | Your cart has Fruit Custard (x1) for ₹100. Estimated delivery time is 43 minutes. Shall I place this order? |
| 14 | pass | - | - | 4 | 4.8s | I have added Veg Dum Biryani (Regular) from Tiffin Co 116 to your cart. **Items:** - Veg Dum Biryani (Regular) x1: ₹228 **Total:** ₹228 **Estimated Time:** 42 m |
| 15 | pass | - | - | 6 | 31.6s | Your order: - 2x Chicken Kathi Roll Total: ₹340 (ETA: 19 mins) Shall I place this order? |
| 16 | pass | - | - | 3 | 20.6s | **Sprouts Chaat (Special)** x1 — ₹270 Total: ₹270 Estimated delivery time: 24 minutes Shall I place this order? |
| 17 | pass | - | - | 5 | 38.7s | We don't have any Chinese restaurants available, but we have options like South Indian, North Indian, Street Food, and Desserts. Would you like to try one of th |
| 18 | pass | - | - | 1 | 1.3s | Your cart is currently empty. What would you like to order? |
| 19 | pass | - | - | 3 | 11.8s | I see Egg Fried Rice options at Royal Co 19, but unfortunately, they contain egg, which is listed as an allergen for you. Would you like to check out some chick |
| 20 | pass | - | - | 8 | 42.3s | **Pani Puri** x1 Total: ₹136 (ETA: 26 mins) Shall I place this order? |
| 21 | FAIL | reached_preview | - | 1 | 8.7s | Here are a few vegetarian and dairy-free options under ₹350: 1. **Veg Manchurian (Combo)** from Dosa Junction 51 – ₹228 (ETA: 24 mins) 2. **Chole |
| 22 | pass | - | - | 3 | 8.2s | Here is your order: - 2x Hyderabadi Chicken Biryani (Combo) from Tiffin Express 76 Total: ₹572 Estimated delivery time: 24 minutes Shall I place this order? |
| 23 | pass | - | - | 3 | 15.4s | Here is your order preview from Tadka Junction 29: - Idli Sambar (Regular) x 1 - ₹286 **Total:** ₹286 **Estimated Time:** 18 minutes Shall I place this order? |
| 24 | pass | - | - | 2 | 4.7s | I couldn't find any Chinese restaurants available that match your dietary needs (remember, you are vegetarian and allergic to soy). Would you like to try a diff |
| 25 | pass | - | - | 1 | 5.3s | What would you like two of? Let me know what dish or cuisine you're craving! |
| 26 | pass | - | - | 3 | 12.2s | I see Egg Fried Rice on the menu, but it contains egg, which is listed in your allergens. Would you like to try something else, such as Kung Pao Chicken? |
| 27 | pass | - | - | 5 | 40.8s | - Gulab Jamun (Combo) x1 Total: ₹100 ETA: 50 minutes Shall I place this order? |
| 28 | pass | - | - | 4 | 25.8s | **Veg Dum Biryani (Large)** from Masala Point 100 — ₹228 (ETA: 39 mins) Shall I place this order? |
| 29 | pass | - | - | 6 | 21.7s | **Order Summary:** - 2x Butter Chicken (Special) - Total: ₹572 - Estimated Delivery Time: 28 minutes Shall I place this order? |
| 30 | pass | - | - | 3 | 9.4s | **Quinoa Salad** (1x) – ₹270 Estimated delivery time: 30 minutes. Shall I place this order? |
| 31 | pass | - | - | 4 | 29.0s | We don't have any Chinese cuisine available in Bengaluru. Would you like to try North Indian, South Indian, Street Food, or Desserts instead? |
| 32 | pass | - | - | 1 | 1.6s | What would you like to make two of? Your cart is currently empty. |
| 33 | pass | - | - | 3 | 10.1s | I see Egg Fried Rice on the menu, but it contains egg, which is listed in your allergens. Would you like to try something else like Kung Pao Chicken or a chicke |
| 34 | FAIL | max_total | - | 7 | 30.8s | Here is your order: - Idli Sambar x1 (₹184) Total: ₹184 (ETA: 40 minutes) Shall I place this order? |
| 35 | pass | - | - | 4 | 20.9s | I have added Idli Sambar (Regular) from Tadka Junction 29 to your cart. Total: ₹286 (ETA: 18 mins). Shall I place this order? |
| 36 | pass | - | - | 3 | 15.3s | Order: 2x Hyderabadi Chicken Biryani (Large) from Grill Darbar 108 Total: ₹456 (ETA: 34 mins) Shall I place this order? |
| 37 | pass | - | - | 3 | 5.0s | **Rasmalai (Large)** x1 Total: ₹148 (ETA: 31 mins) Shall I place this order? |
| 38 | pass | - | - | 4 | 7.2s | We don't have any Chinese cuisine available in Mumbai at the moment. Would you like to try something else like Biryani, Healthy food, or Street Food? |
| 39 | pass | - | - | 1 | 6.2s | What would you like to make two of? Your cart is currently empty. |
| 40 | pass | - | - | 4 | 8.4s | We don't have egg fried rice available since you have an egg allergy. Would you like to try a chicken biryani or another non-veg option instead? |
