#!/bin/bash
# Batch WAV/MP3 to OGG Vorbis with FFmpeg - 128kbps for ~90% size reduction
# Source: /Users/jon/ago/punko-1/assets
# Target: /Users/jon/ago/punko-1/assets-optimized

source_folder="/Users/jon/ago/punko-4/assets/common/sfx/"
output_folder="/Users/jon/ago/punko-4/assets/common/sfx/ogg"
bitrate="96k"  # Adjust: 128k (better quality), 96k (smaller), 192k (better quality)

# Check if source exists
if [ ! -d "$source_folder" ]; then
    echo "Error: Source folder '$source_folder' not found!"
    exit 1
fi

# Create output folder if needed
mkdir -p "$output_folder"

# Recursively find and convert WAV/MP3 files
find "$source_folder" -type f \( -iname "*.wav" -o -iname "*.mp3" \) -print0 | while IFS= read -r -d '' file; do
    rel_path="${file#$source_folder/}"
    output_file="$output_folder/${rel_path%.*}.ogg"
    output_dir=$(dirname "$output_file")
    mkdir -p "$output_dir"
    
    echo "Converting: $file -> $output_file"
    ffmpeg -i "$file" -codec:a libvorbis -b:a $bitrate -y "$output_file"  # libvorbis for OGG
done

echo "Batch complete! Check $output_folder for OGG files."
