plugins {
    alias(libs.plugins.paperPlugin)
}

repositories {
    mavenCentral()
}

paperPlugin {
    paper(libs.platform.paper)
    paperDescriptor()
    jarName = "FastLeafDecay-${project.version}"
}

tests {
    junit(libs.junit.bom)
    mockito(libs.mockito.core)
}

dependencies {
    compileOnly(libs.configurate.yaml)
    testImplementation(libs.configurate.yaml)
    testImplementation(libs.junit.jupiter)
    testImplementation(libs.mockito.junit.jupiter)
}

tasks.jar {
    // The plugin jar (the shadow jar) inherits this manifest.
    manifest {
        attributes("Automatic-Module-Name" to "com.cavetale.fastleafdecay")
    }
}

tasks.processResources {
    // The loader downloads the same Configurate version that the plugin is compiled against.
    val configurateVersion = libs.versions.configurate.yaml.get()
    inputs.property("configurateVersion", configurateVersion)
    filesMatching("configurate-yaml-version.txt") {
        expand("version" to configurateVersion)
    }
}
