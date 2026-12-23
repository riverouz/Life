# Other people's work inside the Android app

| What | Licence | Where |
| --- | --- | --- |
| UnifiedPush connector 3.0.10 (`org.unifiedpush.android:connector`) | Apache-2.0 | https://codeberg.org/UnifiedPush/android-connector |
| UnifiedPush embedded FCM distributor 3.1.0 (`org.unifiedpush.android:embedded-fcm-distributor`) | LGPL-2.1-or-later | https://codeberg.org/UnifiedPush/android-embedded_fcm_distributor |
| Baloo Bhaijaan 2 (`res/font/baloo_*.ttf`, cut to Latin and Arabic) | SIL OFL 1.1 | https://github.com/EkType/Baloo2 |

The embedded distributor is used unchanged, as the library published on Maven Central. The app is
built without code shrinking, so it can be rebuilt with another version of the library by changing
one line in `app/build.gradle` and running `./gradlew assembleRelease`.
