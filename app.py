from flask import Flask

import config
from routes import register_routes

app = Flask(__name__)

# Flask session 密钥（用于对访客标识做签名 cookie）
app.secret_key = config.SECRET_KEY

# 让接口返回的中文保持原样，不转成转义码
app.json.ensure_ascii = False
app.json.sort_keys = False

register_routes(app)

if __name__ == "__main__":
    app.run(host=config.HOST, port=config.PORT, debug=config.DEBUG)
