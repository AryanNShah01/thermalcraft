# ThermalCraft — 3-4 Minute Demo Script

**Setup before recording:**
- All 3 servers running: Node (`:4000`), Vite (`:5173`), ANSYS FastAPI (`:8000`)
- Browser window at a clean size (1440×900 or your recording resolution), zoomed to 100%
- Close dev tools / other tabs
- Have the app open at `localhost:5173` on the **Design Studio** tab, fresh page load
- A wired/decent mic — you're narrating over your own clicks, no voiceover editing needed

**Pacing:** ~14 beats, each one breath. Don't wait for silence — talk *while* things load; the app's loading states (progress bar, "Analysing your design…") are short and give you something to talk over.

---

## 0:00 – 0:20 | Cold open — what this is

*(Design Studio tab, dome model visible, mid-solve or just-solved)*

> "This is ThermalCraft — a tool that lets anyone, not just engineers, design a passive-solar shelter for extreme cold, high-altitude sites like Ladakh, and get a real, physically simulated answer for how warm it'll stay — no active heating.
>
> Everything you're about to see is driven by an actual ANSYS finite-element thermal solve — not a lookup table, not a guess."

*(Gesture at the 3D model)*

---

## 0:20 – 0:55 | Design Studio — the inputs

*(Scroll through the left panel steps)*

> "You start on the left: **Where & When**. This isn't a hardcoded climate — it's pulling **live weather right now** for Ladakh from a real weather API." 

*(Point at the "Right now in Ladakh (Leh)" card showing live temp/wind/cloud)*

> "You can also simulate a real past week — say, deep January — to stress-test the design against the worst case."

*(Click "Shape & Size" — show Dome/House/Vault options)*

> "Shape, size, orientation — dome, house, or vault, any size, facing any direction."

*(Click "Doors & Windows")*

> "Doors and windows — these directly affect how much heat leaks out."

*(Click "Wall Materials")*

> "And materials — real ones used in Ladakh: rammed earth, stone masonry, PU foam, PCM — you can stack layers for a composite wall. And if you know a material ANSYS doesn't have a preset for, you can type in its actual conductivity and density yourself."

*(Optional: click "+ Use a material not in this list" briefly, then close)*

---

## 0:55 – 1:15 | The 3D model + running the simulation

*(Point at the 3D model, orbit it with mouse drag)*

> "This 3D model updates live as you change inputs — you can drag to orbit, see the shape, the materials, even a heatmap coloring once a result exists."

*(Click "Run Simulation")*

> "When you hit Run Simulation, this isn't instant — it's a real ANSYS MAPDL finite-element solve running in the background. Ten, fifteen seconds. That's the point — it's actually solving physics, not faking a number."

*(Let it run — narrate over the progress bar / spinner)*

> "While that runs — under the hood, this is meshing a 3D solid model of the shelter's walls, roof and floor, solving heat conduction through the envelope, and balancing it against a well-mixed room-air model that accounts for occupants, equipment, sun through the windows, and air leakage."

---

## 1:15 – 1:45 | Results page — the headline

*(Auto-navigates to Results page once done)*

> "The moment it's done, we land on the Results page. This is the big number: efficiency score, energy saved, and — critically — this line here."

*(Point at "Solved by a real ANSYS MAPDL finite-element run in X seconds")*

> "That's not decoration. That confirms this specific result came from a real solve, with the exact solve time, not a mock value."

*(Point at the headline sentence: "Inside stays +28°C while it's +11°C outside...")*

> "Plain language up front: how warm it stays, compared to outside, and how much less heating you'd need than an unimproved structure."

---

## 1:45 – 2:15 | AI Summary + optimization suggestions

*(Point at the AI Summary card)*

> "This card is an AI-generated summary — it reads the actual physics result and explains it in plain English, then gives ranked, specific suggestions for what to change next — reduce air leakage, add insulation, whatever the data actually shows is the biggest lever for *this* design."

*(Scroll to show the numbered optimization list)*

> "These aren't generic tips — they're computed from this run's actual numbers."

---

## 2:15 – 2:50 | Heat Flow 3D view — the standout visual

*(Point at the 3D Heat Flow View panel, particles flowing)*

> "This is the one I want to highlight: a live 3D heat-flow visualization. Every glowing particle is heat actually leaving the shelter — from the roof, walls, or doors and windows — sized by exactly how many watts the solver calculated for that surface. The sun here is positioned using real solar geometry for this site's latitude, the date, and the orientation you picked."

*(Point at the legend — especially if Roof shows "gaining heat")*

> "And notice this — the roof can actually show as *gaining* heat instead of losing it, when there's strong sun. That's real physics: a sunlit roof outpacing indoor temperature. The dashboard calls that out explicitly instead of just showing a confusing negative number."

---

## 2:50 – 3:15 | Charts — temperature, sunlight, heat loss

*(Scroll down through the three chart panels)*

> "Below that: a full 24-hour temperature chart, with a highlighted comfort zone so you can see exactly when the design is in or out of comfortable range. Sunlight captured through the day. And a heat-loss breakdown — roof, walls and floor, doors and windows — so you know exactly where to improve first."

---

## 3:15 – 3:45 | "Why this score?" — the transparency section

*(Scroll to "Why X%? — The Science Behind the Score")*

> "And this is what makes it trustworthy for judges: full transparency. Here's the exact formula, with this run's real numbers plugged in — heat lost, per degree, per square meter, compared against an unimproved baseline shelter, solved by the same engine. No black box."

*(Scroll through the factor cards briefly — U-value, thermal mass, orientation, air leakage)*

> "And six rated factors, each with the physics explained in plain language — what's helping the design, what's hurting it, and why."

---

## 3:45 – 4:00 | Compare & History — close

*(Click "Compare & History" tab)*

> "One more tab — this automatically ranks over a hundred shape, orientation and material combinations to recommend the best design for your site, and keeps a history of every run you've made."

*(Beat, look at camera/screen)*

> "That's ThermalCraft — real ANSYS physics, live weather, and results anyone can actually understand. Thank you."

---

## Notes for recording

- **If Gemini is slow/unavailable during the take:** the AI Summary card falls back automatically to a rule-based summary labeled "Automated Summary" — it still reads well; don't panic or re-take, just don't call it "AI-generated" in that moment, say "auto-generated summary" instead.
- **If you want a guaranteed "roof gaining heat" moment:** use **Live weather** with **South orientation** around midday — sunny days reliably produce this. If it's not showing, that's fine too — the loss-only case looks clean either way.
- **Keep window at desktop size** (≥1280px) throughout — the layout is unoptimized for narrow screens.
- **One retake-safe trick:** you don't have to record it all in one take. The natural break points are exactly the section headers above (Design Studio → Run → Results → Heat Flow → Charts → Why Score → Compare). Record in 2-3 chunks and cut together if easier.
