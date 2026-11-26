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
    app.receiver = app.receiver || [];
    if (!app.receiver.some((r) => r.$['android:name'] === '.PocketWidget'))
      app.receiver.push({
        $: { 'android:name': '.PocketWidget', 'android:exported': 'false' },
        'intent-filter': [
          { action: [{ $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } }] },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/pocket_widget_info',
            },
          },
        ],
      });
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
      for (const filename of ['PocketPackage.kt', 'PocketWidget.kt']) {
        const source = fs
          .readFileSync(path.join(__dirname, 'android', filename), 'utf8')
          .replaceAll('__PACKAGE__', pkg);
        fs.writeFileSync(path.join(java, filename), source);
      }
      for (const [folder, files] of Object.entries({
        layout: ['pocket_widget.xml'],
        xml: ['pocket_widget_info.xml', 'pocket_shortcuts.xml'],
        values: ['pocket_strings.xml'],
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
