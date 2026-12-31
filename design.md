# The look

What the public site and the player's pages look like, and why. The colours and marks live in
`coldwake-frontend/apps/web/src/app/globals.css`, the drawn pictures in `apps/web/public/pictures`.

- **Mood**: a worn field station at dusk. Sharp corners, thin outlines, worn paint. No glass, glow, gradients on text or
  rounded cards.
- **Colour**: one, a dull orange (`--primary`), for what can be pressed first: Watch, Sign up, Download. Everything else
  is grey-blue. Sides have a mark and a colour each, never the colour alone.
- **Type**: Barlow Condensed for titles, ratings and big numbers; the plain face for everything read. Numbers in columns
  are of one width.
- **Wear**: scratches and stains on the page's ground, the top bar, card headers and filled buttons. Never under tables or
  text to be read.
- **Pictures**: `SceneArt` puts the game's own art behind a title, darkened towards the text, or our pixel art where the
  site has none; never both on a page. In the pixel art one pixel is always three on the screen, scenes 960 wide. Text on
  a picture keeps 4.5 to 1. A picture never says something the text doesn't. Pictures of the game are the owner's choice
  and come from outside the project ([matches](docs/matches.md)).
- **Layout**: a top bar and a folding navigation; what stands beside it is at most 90 rem wide, banners take the full
  width. Lists are tables with rows 56 px high, on phones two lines or fewer columns, never scrolled sideways.
- **Filters**: one kind of dropdown, all on one line while there is room, each saying its value in its field. Everything
  asked for is in the address.
- **Charts**: a line for each player or side in the marks' colours, bars in a dull orange, the numbers as a table beneath,
  the library's licence line under each.
- **Motion**: small, and none for whoever asks for less.
