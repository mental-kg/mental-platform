// Finalize Chromium's fragmented recording as a seekable, fast-start MP4.
import AVFoundation
import Foundation

let source = URL(fileURLWithPath: CommandLine.arguments[1])
let destination = URL(fileURLWithPath: CommandLine.arguments[2])
let asset = AVURLAsset(url: source)
guard let session = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetPassthrough) else {
    fatalError("Cannot create video export")
}
session.shouldOptimizeForNetworkUse = true
try await session.export(to: destination, as: .mp4)
let duration = try await AVURLAsset(url: destination).load(.duration)
print(duration.seconds)
