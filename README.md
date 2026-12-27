# a dollar short

a puzzle game with a budget of $1.

**play it: https://cole-godfrey.github.io/a-dollar-short/**

![a man made of three pixels standing under a street lamp in the snow, next to a receipt with the price of everything in the picture](preview.png)

everything in a level has a price. gravity is 10¢, the moon is 25¢ and graphics are 30¢. you buy what he needs to get to the door, and you can take things back for the full price. some levels can only be solved by taking something back. it takes about ten minutes.

the hero is three pixels tall, a cent for each, and there was nothing left for clothes, so those cost real money. there's one hat, one shirt and one pair of pants, $1.40 each, which is a dollar after the card fee, or $3.60 for all three. whoever buys one picks the color and says what it is and who it's from, and he wears it in everybody's game from then on. if it's from a site, the title screen links to it. when he has all three they let him into the party at the end. `wardrobe.json` says what he's got so far.

## how it's made

made with claude code. it's plain javascript and webgl 2, with no libraries and no build step. there are no image or sound files. everything you see is a rectangle, and the light between them is worked out again for every frame, so the lamp lights up the snow and the moon lights up the sea.

to run it, serve the folder with anything, for example `python3 -m http.server`.

- `src/levels.js` is the levels, the prices and most of the words
- `src/world.js` moves him around and keeps track of what's been bought
- `src/light.js` works out the light. it uses radiance cascades, which means short rays from many points and long rays from a few
- `src/things.js` draws the trees, lamps, doors and so on
- `src/sound.js` makes the sounds
- `src/shop.js` is the only part that costs real money

the tune is the entertainer by scott joplin, from 1902. the font is drawn in `fonts/letters.txt` and built by `fonts/make.py`.

## licence

mit
