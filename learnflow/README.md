# 100000why LearnFlow

AI 学习引导应用：用户输入学习意图后，自动生成课程目录，并按「对话讲解 -> 资源推荐 -> 客观题测验 -> 开放问答」完成入门闭环。

## Run

```powershell
cd learnflow
copy backend\config.example.py backend\config.py
# Edit backend\config.py and fill API_KEY.
python -m pip install -r backend\requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 5173
```

Then open:

```text
http://127.0.0.1:5173/
```
