# Publish the website

1. Push the project contents, with index.html at the repository root.
2. Open GitHub repository Settings → Pages.
3. Select Deploy from a branch, main, /(root), then Save.
4. Use the website URL shown in Pages once deployment succeeds.
5. On the repository home, edit About (gear), paste this URL in Website, and Save.

Source: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Credits links

README.md uses [Name](https://github.com/USERNAME). Landing-page credits live in index.html and use HTML links. Keep the original project attribution.

## Updating an existing checkout

Copy these updated files into your existing repository folder. Preserve its .git directory. Run git add ., git commit -m "Update Makan Apa branding", then git push.

## Release verification

Run the Verify Makan Apa workflow before publishing. After Pages deploys,
open the actual HTTPS site and finish setup. Check that a meal can be picked,
saved and logged, and that the RM5 filter works from Home. Reload online to
let the service worker install, then reload offline and confirm the
dashboard and food image still load. For updates, accept the reload prompt
and verify that previously saved meals and settings are still present.
