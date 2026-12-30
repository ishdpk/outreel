// Food and drink shorts. They have no city, and never look as if they show a certain restaurant.

import type { Purpose } from './purpose.ts';

export const food: Purpose = {
  name: 'food',
  hasCity: false,
  script: {
    kind: 'food',
    audience: 'They are for people who love to eat and to look at food. The feeling is a seat right at the counter: warm, close, about texture, steam and sound.',
    reader: 'someone who is getting hungry',
    mustShowExample: 'a bowl of noodle soup on a table',
    leaveOut: 'toppings, side dishes, steam, cutlery, hands and the time of day',
    tone: `Keep it warm and plain, something a person would really say at the table. Name one real thing in the picture, such as the crust, the broth or the glaze, instead of a vague feeling. A cuisine such as Italian or Korean is fine to name. Say nothing about health, diets, ingredients you can't see, or where the food is from. In one video, start each line with a different word. Avoid stock phrases such as "foodie", "mouthwatering", "to die for", "flavor explosion" and "treat yourself". The examples show the tone; never reuse them. Good: "Wait for the cheese to stretch", "Broth first, then the noodles", "That crackle when the knife goes in". Too much: "Surrender to a symphony of flavor".`,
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
