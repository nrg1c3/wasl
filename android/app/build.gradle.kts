plugins { id("com.android.application") }

android {
    namespace = "com.nrg.badalak"
    compileSdk = 36
    defaultConfig {
        // The trial has its own id, so a later store app starts clean with its own key.
        applicationId = "com.nrg.badalak.trial"
        minSdk = 26
        targetSdk = 36
        versionCode = 2
        versionName = "0.2-trial"
    }
    buildTypes {
        // Unsigned on purpose: the key never comes to GitHub. The file is signed outside (see android/README.md).
        release { isMinifyEnabled = false }
        // Only for the emulator test: a made-up speech service and remote inspection.
        debug { applicationIdSuffix = ".dev" }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    androidResources { localeFilters += listOf("ar", "en") }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.core:core:1.13.1")
}
