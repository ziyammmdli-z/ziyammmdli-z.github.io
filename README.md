# Baku After Class — Night Run

I built this portfolio for my SITE 1101 individual project at ADA University. It combines my CV and three Group 4 assignments with a rooftop game set in Baku. Along the way, visitors collect 11 entries about my education, training, volunteering, projects, and interests.

## Pages

- **Home** introduces me and opens the rooftop game, chapter selector, CV log, and Lights Out quick play.
- **About** presents my full CV. **Print / save PDF** opens a print layout, and the Formula 1 section links to Lights Out.
- **Projects** covers Group 4’s breadboard logic, Hour of AI school visit, and LEGO Mindstorms EV3 project from Fall 2026. Each write-up includes a photo, my contribution, and a link to its corresponding game chapter.

## Technologies

The site uses HTML5, CSS, and vanilla JavaScript. Canvas 2D draws the game. The browser provides native dialogs, fullscreen, printing, and localStorage. The fonts are included locally, and the site needs no build step or package installation.

## File structure

| File or folder | Purpose |
| --- | --- |
| index.html | Home cover, portrait, chapter selector, game interface, and shared game dialog. |
| about.html | CV, contact details, Lights Out link, and print button. |
| projects.html | The three SITE 1101 project write-ups, photographs, and chapter links. |
| css/styles.css | Shared typography, navigation, footer, and base styles. |
| css/game.css | Home cover, HUD, touch controls, game dialogs, and activity styles. |
| css/about.css | CV layout and print styles. |
| css/projects.css | Project rows, figures, and the AND gate truth table. |
| js/main.js | Fullscreen, the About print button, and the footer year. |
| js/levels.js | Chapter layouts, collectible IDs and descriptions, and terminal positions. |
| js/game.js | Input, movement, collisions, checkpoints, the HUD, CV log, and chapter flow. |
| js/renderer.js | Canvas drawing for the city, rooftops, player, items, and terminals. |
| js/activities.js | The four terminal activities and their reward content. |
| js/progress.js | Validates and saves the run and the Lights Out record. |
| assets/images/ | Portrait, three project photographs, and the GitHub icon. |
| assets/fonts/ | Local fonts and their licenses. |

## Preview locally

Open **index.html** in a modern browser. For an HTTP preview, open a terminal in the folder containing **index.html** and run the command for your system if Python is installed.

**Windows**

~~~powershell
py -m http.server 8000
~~~

**macOS or Linux**

~~~bash
python3 -m http.server 8000
~~~

Open [localhost:8000](http://localhost:8000/). You can also use the VS Code Live Server extension. For save and reload testing, keep the preview URL consistent because each origin has its own localStorage.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | A / D or Left / Right Arrow | Left / Right |
| Jump | Space, W, or Up Arrow | Jump |
| Use a nearby terminal | E | Use |
| Close a dialog | Escape or the Close button | Close |

You can hold a direction and tap Jump at the same time. The game pauses while a dialog is open. Use the header button to enter or exit fullscreen in browsers that support it.

## How the playable CV works

Choose **Start the run**, **Continue the run**, or a chapter directly. The route bar shows the player’s position and the locations of that chapter’s entries. Landing on a main rooftop updates its checkpoint. Falling returns you to the saved rooftop with your collected entries intact.

| Chapter | CV entries | Terminal activity |
| --- | --- | --- |
| Logic Lab | 2 | Power the AND gate |
| Code Club | 3 | Build the sequence |
| Pit Lane | 2 | Lights Out |
| Robotics Studio | 4 | Follow the trail |

Finding every entry in a chapter unlocks its terminal. Completing the activity reveals a CV reward and a link to the matching About or Projects section. The CV log lists discoveries newest first. Completing all four chapters reveals the full-CV, projects, email, and replay options.

The browser saves the current chapter, unlocked entries, completions, rooftop checkpoints, and best Lights Out time under **baku-after-class.night-run.v1**. **Play again** resets the run and keeps the reaction record. Lights Out quick play saves the record independently of chapter completion.

## Image and font credits

- Ziya Məmmədli supplied the portrait and the Group 4 photographs for Breadboard Logic, Hour of AI, and the EV3 test track.
- The Baku-inspired fallback skyline and game graphics are drawn in Canvas. To use separate Baku artwork, put it at **assets/images/baku-night.webp** and set the landing section’s **data-baku-artwork** attribute in **index.html** to **./assets/images/baku-night.webp**.
- The repository link uses the [GitHub mark](https://brand.github.com/foundations/logo).
- Roboto by the Roboto Project Authors and Space Mono by the Space Mono Project Authors use the SIL Open Font License. Both fonts are included locally. [Roboto license](assets/fonts/Roboto-OFL.txt) · [Space Mono license](assets/fonts/SpaceMono-OFL.txt)
- The Hour of AI project used Microsoft’s [MakeCode Bug Arena activity](https://arcade.makecode.com/skillmap/educator-info/bug-arena-info).

## Publish on GitHub Pages

1. Copy **index.html**, **about.html**, **projects.html**, **css/**, **js/**, **assets/**, and **README.md** into the root of the GitHub repository checkout. In the current workspace, the nested checkout is **ziyammmdli-z.github.io/**.
2. From the repository checkout, commit the files and push them to **main**.

   ~~~sh
   git add index.html about.html projects.html css js assets README.md
   git commit -m "Publish Baku After Class portfolio"
   git push origin main
   ~~~

3. In the repository, open **Settings → Pages**. Select **Deploy from a branch**, choose **main** and **/(root)**, then save. [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
4. When deployment completes, open the URL shown in Pages. Test Home, About, Projects, and a project’s chapter link on the published site. [GitHub repository](https://github.com/ziyammmdli-z/ziyammmdli-z.github.io) · [GitHub Pages](https://ziyammmdli-z.github.io/)

Keep the current folder names and capitalization. The site uses relative URLs for pages and assets, so it also works when served from a GitHub Pages project subdirectory.
