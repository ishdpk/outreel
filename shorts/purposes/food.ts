// Food and drink shorts. They have no city, and never look as if they show a certain restaurant.

import type { Purpose } from './purpose.ts';

export const food: Purpose = {
  name: 'food',
  hasCity: false,
  script: {
    kind: 'food',
    audience: 'They are for people who love to eat and to look at food. The feeling is a friend sending you a clip because they know you will want it too.',
    reader: 'someone who is getting hungry',
    mustShowExample: 'a bowl of noodle soup on a table',
    leaveOut: 'toppings, side dishes, steam, cutlery, hands and the time of day',
    about: `Write about how people really eat: just one bite, sharing that isn't sharing, being full until dessert shows up. Name one real thing in the picture, such as the crust, the broth or the glaze, instead of a vague feeling. A cuisine such as Italian or Korean is fine to name. Say nothing about health, diets, ingredients you can't see, or where the food is from.`,
    examples: {
      'group-chat': ["them: u hungry / me: no / them: I'm getting pizza / me: omw", "me: just getting coffee / them: ok / them: that was an hour ago / me: they had cake / them: bring me some or don't come home"],
      'this-or-that': ["Crust or cheese? / Crust / Cheese / You only get one", "Corner piece or middle? / Corner / Middle / Wrong answer btw"],
      'top-3': ["Pizza slices, ranked / First slice / Last slice / Cold, next morning", "Reasons to order dessert / You're sad / You're happy / It's a weekday"],
      'one-line': ["me after saying I wasn't hungry", "how I look at the waiter coming with someone else's food"],
      captions: ["Me: I'm not even hungry / Okay but look at that crust", "You said we'd share / That was before the cheese", "The noise that crust makes / Yeah, dinner's sorted"],
    },
    music: [
      'Calm suits coffee, tea, baking and slow cooking. Dreamy suits desserts and dinner by candlelight. Upbeat suits street food, grills, snacks and busy kitchens. Epic suits flames, big feasts and slow motion.',
      'Where two fit, the feel of the shots decides.',
    ],
  },
  check: {
    kind: 'food',
    viewers: 'Hungry people',
    questions: [
      {
        name: 'showsSubject',
        ask: 'true only if the food or drink in the frames is clearly what the topic names, while it is made, served or eaten. False if it is a similar dish, such as pho when the topic is ramen, or if you can\'t tell. If the topic is a cuisine or a kind of food, a dish that clearly belongs to it is enough.',
        good: true,
        problem: 'is not clearly the dish in the topic',
      },
    ],
  },
  claims:
    /\b(health(y|ier|iest)?|nutritious|superfoods?|low[- ](fat|carb|calorie|sugar)|calories?|protein|diet|detox|vegan|vegetarian|plant-based|halal|kosher|gluten|organic|sugarless|authentic|original|traditional|genuine|homemade|award\w*|secret (recipe|ingredient)|world['’]s)\b/i,
  // Never add a word because a topic had it: it could be a restaurant.
  names:
    /\b(African|American|Argentinian|Asian|Austrian|Belgian|Brazilian|British|Cajun|Cantonese|Caribbean|Chinese|Creole|Cuban|Danish|Dutch|Egyptian|English|Ethiopian|European|Filipino|French|German|Greek|Hawaiian|Hungarian|Indian|Indonesian|Irish|Israeli|Italian|Jamaican|Japanese|Korean|Lebanese|Malaysian|Mediterranean|Mexican|Moroccan|Neapolitan|Nigerian|Persian|Peruvian|Polish|Portuguese|Russian|Scandinavian|Scottish|Sicilian|Singaporean|Spanish|Swedish|Swiss|Szechuan|Sichuan|Taiwanese|Tex-Mex|Thai|Tunisian|Turkish|Ukrainian|Vietnamese|Peking duck|Buffalo wings|Caesar salad|Margherita)\b/g,
  topic: {
    search: 'food',
    vague: ['food', 'dish', 'meal', 'cuisine', 'recipe', 'drink', 'plate', 'fresh', 'delicious'],
    sameAs: [
      ['barbecue', 'bbq', 'grilled meat', 'grill'],
      ['burger', 'hamburger', 'cheeseburger'],
      ['fries', 'french fries'],
    ],
    choice: {
      option: 'setting',
      label: 'Setting',
      values: {
        'street-food': ['street food', 'food stall', 'food truck', 'market'],
        'home-cooking': ['home cooking', 'kitchen', 'homemade', 'home'],
        cafe: ['cafe', 'coffee shop', 'bakery'],
        'fine-dining': ['fine dining', 'restaurant', 'gourmet', 'chef'],
      },
    },
  },
};
