# TabStorage

עורך טאבים בסגנון Guitar Pro לטלפון ולמחשב: טאב עם קצב, ניגון, ייצוא של תיבות נבחרות (תמונה, PDF, Guitar Pro, MIDI, טקסט) ושיתוף טאב בתוך קישור.

נוצר על ידי דין קילשטיין.

אפשר להתקין כאפליקציה: בטלפון "הוסף למסך הבית" (בספארי: שיתוף ואז הוסף למסך הבית). האפליקציה עובדת גם בלי חיבור לאינטרנט אחרי הביקור הראשון.

קיצורי המקלדת במחשב כמו ב-Guitar Pro (מקש ? פותח את הרשימה). פתיחת קובץ Guitar Pro עם כמה ערוצים שואלת איזה ערוץ לפתוח.

קישור לטאב נראה כך: `https://deankilll.github.io/tabstorage/#tab-...`. כל התוכן נמצא בתוך הקישור עצמו. מי שפותח אותו מקבל את הטאב כשיר חדש בדפדפן שלו.

## Third-party parts

- alphaTab 1.9.0 (MPL-2.0), https://github.com/CoderLine/alphaTab. `alphaTab.min.js` is the published build with four small patches: Html5Canvas keeps a scratch 2D context outside beginRender/endRender (so bend skylines can be measured in the canvas engine), tab rhythm stems start below the staff (with augmentation dots beside the stem, or right of the flag of a single note), the first metronome beat of a bar plays at full velocity so it gets its own click, and pause/stop during the count-in drop the count-in. See `licenses/alphaTab-LICENSE.txt`.
- Bravura music font (SIL Open Font License), embedded in `font.js`. See `licenses/Bravura-OFL.txt`.
- GeneralUser GS soundfont by S. Christian Collins (free to use and redistribute), trimmed to the guitar and bass presets and compressed to SF3, embedded in `soundfont.js`. See `licenses/GeneralUser-GS-LICENSE.txt`.
- mp4-muxer (MIT), https://github.com/Vanilagy/mp4-muxer, embedded as `mp4-muxer.js` for exporting the playing video. See `licenses/mp4-muxer-LICENSE.txt`.
