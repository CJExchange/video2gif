import os
import subprocess
import uuid
import time
import threading
from flask import Flask, request, render_template, jsonify, send_from_directory

# ----------------- 配置 -----------------
PORT = 9622
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'mp4', 'mov', 'avi', 'webm', 'mkv'}
# 文件清理配置
FILE_MAX_AGE_SECONDS = 24 * 3600  # 文件最大存活时间 (24小时)
CLEANUP_INTERVAL_SECONDS = 6 * 3600  # 清理任务运行间隔 (6小时)

# ----------------- 初始化 Flask 应用 -----------------
app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 1024 * 1024 * 500  # 限制上传大小为 500MB

# 确保上传文件夹存在
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)


# ----------------- 辅助函数和后台任务 -----------------
def allowed_file(filename):
    """检查文件扩展名是否合法"""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def cleanup_files():
    """后台线程任务：定期清理旧文件"""
    while True:
        print(f"[{time.ctime()}] Running cleanup task...")
        try:
            for filename in os.listdir(UPLOAD_FOLDER):
                filepath = os.path.join(UPLOAD_FOLDER, filename)
                if os.path.isfile(filepath):
                    file_age = time.time() - os.path.getmtime(filepath)
                    if file_age > FILE_MAX_AGE_SECONDS:
                        print(f"Deleting old file: {filename}")
                        os.remove(filepath)
        except Exception as e:
            print(f"Error during cleanup: {e}")
        # 等待下一次清理
        time.sleep(CLEANUP_INTERVAL_SECONDS)


# ----------------- 路由和视图函数 -----------------
@app.route('/')
def index():
    return render_template('index.html')


@app.route('/upload', methods=['POST'])
def upload_video():
    if 'video' not in request.files:
        return jsonify({"error": "没有文件部分"}), 400
    file = request.files['video']
    if file.filename == '':
        return jsonify({"error": "未选择文件"}), 400
    if file and allowed_file(file.filename):
        ext = file.filename.rsplit('.', 1)[1].lower()
        unique_filename = f"{uuid.uuid4()}.{ext}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
        file.save(filepath)
        return jsonify({"success": True, "filename": unique_filename})
    else:
        return jsonify({"error": "文件类型不允许"}), 400


@app.route('/convert', methods=['POST'])
def convert_to_gif():
    """处理 GIF 转换请求 (带 Gifsicle 压缩功能)"""
    data = request.get_json()

    # --- 获取所有参数 ---
    input_filename = data.get('filename')
    start_time = float(data.get('startTime', 0))
    end_time = float(data.get('endTime', 5))
    duration = end_time - start_time

    if duration <= 0:
        return jsonify({"error": "结束时间必须大于开始时间"}), 400

    crop_w = int(data.get('cropW'))
    crop_h = int(data.get('cropH'))
    crop_x = int(data.get('cropX'))
    crop_y = int(data.get('cropY'))
    scale = int(data.get('scale', 480))
    fps = int(data.get('fps', 15))

    # --- 获取新增的 Gifsicle 压缩参数 ---
    enable_compression = data.get('enableCompression', False)
    compression_level = int(data.get('compressionLevel', 2))
    lossy_level = int(data.get('lossyLevel', 0))
    colors_count = int(data.get('colorsCount', 256))

    if not input_filename:
        return jsonify({"error": "缺少输入文件名"}), 400

    input_path = os.path.join(app.config['UPLOAD_FOLDER'], input_filename)

    # --- 文件路径管理 ---
    # FFMPEG 先生成一个临时的未压缩 GIF
    temp_output_filename = f"temp_{uuid.uuid4()}.gif"
    temp_output_path = os.path.join(app.config['UPLOAD_FOLDER'], temp_output_filename)
    # 最终输出的文件
    final_output_filename = f"{uuid.uuid4()}.gif"
    final_output_path = os.path.join(app.config['UPLOAD_FOLDER'], final_output_filename)

    # --- FFMPEG 命令 (与之前相同) ---
    base_filters = f"crop={crop_w}:{crop_h}:{crop_x}:{crop_y},scale={scale}:-1:flags=lanczos,fps={fps}"
    filter_complex = f"[0:v]{base_filters},split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle"

    ffmpeg_cmd = [
        'ffmpeg', '-ss', str(start_time), '-t', str(duration),
        '-i', input_path, '-filter_complex', filter_complex,
        '-y', temp_output_path
    ]

    try:
        # 步骤 1: 运行 FFMPEG 生成初始 GIF
        print("Running FFMPEG command:", " ".join(ffmpeg_cmd))
        subprocess.run(ffmpeg_cmd, check=True, capture_output=True, text=True, timeout=120)

        # 步骤 2: 如果启用了压缩，则调用 Gifsicle
        if enable_compression:
            # --- 构建 Gifsicle 命令 ---
            gifsicle_cmd = [
                'gifsicle',
                f'-O{compression_level}'  # 优化等级，例如 -O3
            ]
            if lossy_level > 0:
                gifsicle_cmd.append(f'--lossy={lossy_level}')
            if 2 <= colors_count < 256:
                gifsicle_cmd.append(f'--colors={colors_count}')

            gifsicle_cmd.extend(['-o', final_output_path, temp_output_path])

            print("Running Gifsicle command:", " ".join(gifsicle_cmd))
            # 运行 Gifsicle 命令
            subprocess.run(gifsicle_cmd, check=True, capture_output=True, text=True, timeout=60)

            # 压缩完成后，删除临时的 FFMPEG 输出文件
            if os.path.exists(temp_output_path):
                os.remove(temp_output_path)

            # 最终返回的路径是压缩后的文件路径
            result_path = f"/uploads/{final_output_filename}"

        else:
            # 如果不压缩，直接将临时文件重命名为最终文件
            os.rename(temp_output_path, final_output_path)
            result_path = f"/uploads/{final_output_filename}"

        return jsonify({"success": True, "gif_path": result_path})

    except subprocess.CalledProcessError as e:
        error_source = "Gifsicle" if enable_compression and "gifsicle" in " ".join(e.cmd) else "FFMPEG"
        print(f"{error_source} Error: {e.stderr}")
        # 清理可能产生的临时文件
        if os.path.exists(temp_output_path): os.remove(temp_output_path)
        if os.path.exists(final_output_path): os.remove(final_output_path)
        return jsonify({"error": f"{error_source} 处理失败", "details": e.stderr}), 500
    except subprocess.TimeoutExpired:
        error_source = "Gifsicle" if enable_compression else "FFMPEG"
        print(f"{error_source} command timed out.")
        if os.path.exists(temp_output_path): os.remove(temp_output_path)
        if os.path.exists(final_output_path): os.remove(final_output_path)
        return jsonify({"error": "处理超时，请尝试缩短时长或降低参数"}), 500
    except Exception as e:
        print(f"Server Error: {e}")
        # 清理可能产生的临时文件
        if os.path.exists(temp_output_path): os.remove(temp_output_path)
        if os.path.exists(final_output_path): os.remove(final_output_path)
        return jsonify({"error": "服务器内部错误", "details": str(e)}), 500


@app.route('/uploads/<filename>')
def uploaded_file(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)


# ----------------- 主程序入口 -----------------
if __name__ == '__main__':
    # 将清理任务放到一个后台守护线程中运行
    # 设置为 daemon=True 意味着主程序退出时，该线程也会立即退出
    cleanup_thread = threading.Thread(target=cleanup_files, daemon=True)
    cleanup_thread.start()

    app.run(host='127.0.0.1', port=PORT, debug=True)