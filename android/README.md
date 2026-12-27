# Badalak Android trial

A small Android app that opens the live site (https://badalak.nrg-egypt.com) full screen, with Badalak's own icon and no browser. The screens are the live ones: a change on the site shows here with no new file.

- `MainActivity.java`: the page, permissions, pickers, links, sharing in and out, back, no-net screen.
- `Speech.java`: the phone's speech-to-text (Google's, as Chrome uses) and voice.
- `assets/bridge.js`: gives the page the Chrome names Android's page view lacks. Only Badalak's own address can use it.
- Test build only: `FakeEar` (a made-up speech service) for `test/phone.mjs`.

Rules: no key, password or calls link in this folder. GitHub builds an **unsigned** file; it is signed outside GitHub with the trial key, which stays out of this repository. An update must be signed with the same key and have a higher `versionCode`.
Package: `com.nrg.badalak.trial` (a store app would use its own id and key).
