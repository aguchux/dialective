import type { ConfigContext, ExpoConfig } from 'expo/config';

// Everything static lives in app.json. This file only adds values that come
// from the build environment.
//
// google-services.json (Firebase Android config, needed for FCM push) is not
// committed. EAS builds get it from the GOOGLE_SERVICES_JSON file environment
// variable; local prebuilds fall back to the gitignored ./google-services.json.
export default ({ config }: ConfigContext): ExpoConfig =>
  ({
    ...config,
    android: {
      ...config.android,
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    },
  }) as ExpoConfig;
