# Video to GIF Converter

A web application for converting video files to GIF images with customizable settings.

## Features

- Drag and drop video upload
- Video preview with metadata display
- Customizable time range selection
- Adjustable dimensions with aspect ratio preservation
- Quality settings (FPS, quality level)
- GIF preview and download

## Requirements

- Python 3.6+
- FFmpeg installed on your system

## Installation

1. Clone this repository:
```
git clone https://github.com/yourusername/video2gif.git
cd video2gif
```

2. Install the required Python packages:
```
pip install -r requirements.txt
```

3. Make sure FFmpeg is installed on your system:
   - **macOS**: `brew install ffmpeg`
   - **Ubuntu/Debian**: `sudo apt-get install ffmpeg`
   - **Windows**: Download from [ffmpeg.org](https://ffmpeg.org/download.html) and add to PATH

## Usage

1. Start the application:
```
python app.py
```

2. Open your browser and navigate to:
```
http://localhost:9622
```

3. Upload a video by dragging and dropping or clicking the upload area

4. Customize your GIF settings:
   - Set start and end times
   - Adjust dimensions
   - Configure quality settings

5. Click "Convert to GIF" and wait for the conversion to complete

6. Preview and download your GIF

## Project Structure

```
video2gif/
├── app.py                 # Flask application
├── requirements.txt       # Python dependencies
├── static/
│   ├── css/
│   │   └── style.css      # Application styles
│   ├── js/
│   │   └── main.js      # Frontend JavaScript
│   └── uploads/           # Uploaded videos and generated GIFs
└── templates/
    └── index.html         # Main HTML template
```

## License

MIT 