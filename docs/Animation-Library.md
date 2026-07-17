# Animation Library

Application logic calls semantic IDs such as idle.default, move.walk, move.run, move.crawl_out, rest.sit, rest.lie, emotion.laugh, emotion.cry, emotion.angry, activity.read, activity.drink and celebrate.default.

Fallback order: compatible alternative -> expression only -> neutral idle -> never crash conversation.

Animation packs declare schema, ID, renderer compatibility, semantic map, transitions, duration, interruptibility and capability requirements.

Accessibility supports reduced motion, no flashing, intensity, idle frequency and complete disable.
