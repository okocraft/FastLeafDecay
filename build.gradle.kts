plugins {
    alias(libs.plugins.paperPlugin)
}

repositories {
    mavenCentral()
    maven("https://repo.papermc.io/repository/maven-public/") {
        content {
            includeGroup("org.geysermc.configurate")
        }
    }
}

paperPlugin {
    paper(libs.platform.paper)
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
