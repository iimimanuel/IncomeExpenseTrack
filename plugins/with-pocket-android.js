const {
  withAndroidManifest,
  withMainApplication,
  withDangerousMod,
  AndroidConfig,
} = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');
module.exports = function withPocketAndroid(config) {
  config = withAndroidManifest(config, (config) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    app.$['android:allowBackup'] = 'false';
    // LAN WebSockets carry authenticated AES-GCM envelopes; never send plaintext finance data.
    app.$['android:usesCleartextTraffic'] = 'true';
    app.receiver = app.receiver || [];
    for (const [name, label, resource] of [
      ['.PocketWidget', '@string/pocket_quick_add', '@xml/pocket_widget_info'],
      ['.ReceiptWidget', '@string/pocket_receipt_name', '@xml/pocket_receipt_info'],
    ]) {
      const receiver = {
        $: { 'android:name': name, 'android:label': label, 'android:exported': 'false' },
        'intent-filter': [
          { action: [{ $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } }] },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': resource,
            },
          },
        ],
      };
      const index = app.receiver.findIndex((entry) => entry.$['android:name'] === name);
      if (index === -1) app.receiver.push(receiver);
      else app.receiver[index] = receiver;
    }
    const activity = app.activity.find((a) => a.$['android:name'] === '.MainActivity');
    activity['meta-data'] = activity['meta-data'] || [];
    if (!activity['meta-data'].some((m) => m.$['android:name'] === 'android.app.shortcuts'))
      activity['meta-data'].push({
        $: { 'android:name': 'android.app.shortcuts', 'android:resource': '@xml/pocket_shortcuts' },
      });
    return config;
  });
  config = withMainApplication(config, (config) => {
    if (!config.modResults.contents.includes('add(PocketPackage())')) {
      const marker = /val packages = PackageList\(this\)\.packages/;
      if (!marker.test(config.modResults.contents))
        throw new Error('MainApplication template changed: manually register PocketPackage.');
      config.modResults.contents = config.modResults.contents.replace(
        marker,
        'val packages = PackageList(this).packages\n            packages.add(PocketPackage())',
      );
    }
    return config;
  });
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const root = config.modRequest.platformProjectRoot;
      const pkg = config.android.package;
      const java = path.join(root, 'app/src/main/java', ...pkg.split('.'));
      fs.mkdirSync(java, { recursive: true });
      for (const filename of ['PocketPackage.kt', 'PocketWidget.kt', 'ReceiptWidget.kt']) {
        const source = fs
          .readFileSync(path.join(__dirname, 'android', filename), 'utf8')
          .replaceAll('__PACKAGE__', pkg);
        fs.writeFileSync(path.join(java, filename), source);
      }
      for (const [folder, files] of Object.entries({
        layout: ['pocket_widget.xml', 'pocket_receipt.xml'],
        xml: ['pocket_widget_info.xml', 'pocket_receipt_info.xml', 'pocket_shortcuts.xml'],
        values: ['pocket_strings.xml'],
        drawable: ['pocket_receipt_paper.xml', 'pocket_receipt_rule.xml'],
      })) {
        const dest = path.join(root, 'app/src/main/res', folder);
        fs.mkdirSync(dest, { recursive: true });
        for (const file of files) {
          const source = fs.readFileSync(path.join(__dirname, 'android', file), 'utf8');
          fs.writeFileSync(path.join(dest, file), source.replaceAll('__PACKAGE__', pkg));
        }
      }
      return config;
    },
  ]);
};
