# iosadnetwork

Clean, compare and export SKAdNetwork IDs.

**Use it: https://iosadnetwork.github.io**

- Paste plist XML, JSON, CSV or loose text, in any mix
- Changes IDs to lowercase, removes duplicates and explains every value it leaves out
- Compares two lists, so you can see which IDs are missing from your app
- Exports `SKAdNetworkItems` as plist XML or JSON, or a plain list as JSON or CSV
- Runs in the browser. Your lists are not sent anywhere

Apple's [Configuring a source app](https://developer.apple.com/documentation/storekit/configuring-a-source-app) describes the plist format and the lowercase rule.

## Limits

- It does not include a list of ad networks. Get IDs from each network.
- It checks the format only. It can't tell whether an ID is real or current.
- The 10 character length check is a rule of thumb for spotting copy errors, not an Apple rule. Those IDs are flagged and kept.
- Input is limited to 2 million characters per list.

## Develop

```sh
npm test        # needs Node 20 or later
npm start       # http://localhost:8000
```

`core.js` has no DOM access and can be used in a script.

## License

MIT. Independent project, not affiliated with Apple or any ad network.
