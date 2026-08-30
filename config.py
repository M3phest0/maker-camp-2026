import os

# config.py 所在目录（项目根目录），用 __file__ 计算，避免相对路径问题
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# 数据文件路径
DATA_FILE = os.path.join(BASE_DIR, "data", "cards.json")
# 访客点赞去重记录（visitor_id -> 已点赞的 card_id 列表）
LIKES_FILE = os.path.join(BASE_DIR, "data", "likes.json")

# 服务器配置
HOST = "0.0.0.0"
PORT = 5000
DEBUG = True

# Flask session 密钥（用于对访客标识做签名 cookie）
SECRET_KEY = "shared-wall-dev-secret-change-me-in-prod"
