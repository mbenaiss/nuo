import Foundation

/// The files shown in 3D. Quick Look opens none of them on the iPhone.
enum ModelFile {
    static func matches(name: String, mime: String? = nil) -> Bool {
        ["stl", "3mf", "obj"].contains((name as NSString).pathExtension.lowercased())
            || mime.map { ["model/stl", "model/3mf", "model/obj"].contains($0) } == true
    }
}
