fn main() {
    // Re-embed the executable/installer icon whenever the icon set changes.
    println!("cargo:rerun-if-changed=icons");
    println!("cargo:rerun-if-changed=../branding/bitesize-icon.svg");
    tauri_build::build()
}
