from flask import Flask, render_template

app = Flask(__name__)

# Route to serve the HTML page
@app.route('/')
def home():
    # Flask automatically looks for files in the 'templates' folder
    return render_template('index.html')

if __name__ == '__main__':
    print("FRONTEND (Flask) running on http://localhost:5000")
    app.run(debug=True, port=5000)