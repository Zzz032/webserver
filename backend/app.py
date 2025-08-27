from flask import Flask, request, session, redirect, url_for, render_template, jsonify, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash
from flask_cors import CORS
from pymongo import MongoClient
import os
import requests
from datetime import datetime
import pytz
import re
import signal
import sys
from autocorrect import Speller
import openai

app = Flask(__name__, static_folder='../public', template_folder='templates')
app.secret_key = 'your-secret-key'
CORS(app, supports_credentials=True)

# OpenAI API key
openai.api_key = 'your-openai-api-key'

# Connect to MongoDB Atlas
atlas_uri = 'mongodb+srv://developer:123@atlascluster.eggg5q2.mongodb.net/'
dbname = 'webserver'
collection_name = 'MKSN'
index_name = 'MSKNindex'

class AtlasClient:
    def __init__(self, atlas_uri, dbname):
        self.mongodb_client = MongoClient(atlas_uri)
        self.database = self.mongodb_client[dbname]

    def ping(self):
        self.mongodb_client.admin.command('ping')

    def get_collection(self, collection_name):
        return self.database[collection_name]

    def find(self, collection_name, filter={}, limit=100):
        collection = self.database[collection_name]
        return list(collection.find(filter=filter, limit=limit))

    def text_search(self, collection_name, index_name, search_query, limit=100):
        collection = self.database[collection_name]
        results = collection.aggregate([
            {
                '$search': {
                    'index': index_name,
                    'text': {
                        'query': search_query,
                        'path': {
                            'wildcard': '*'  # Search across all text fields
                        }
                    }
                }
            },
            {
                '$addFields': {
                    'score': {'$meta': 'searchScore'}
                }
            },
            {
                '$sort': {
                    'score': -1
                }
            },
            {
                '$limit': 100  # Adjust this limit based on expected result set size
            },
            {
                '$group': {
                    '_id': None,
                    'results': {'$push': '$$ROOT'},
                    'maxScore': {'$max': '$score'}
                }
            },
            {
                '$project': {
                    'results': {
                        '$filter': {
                            'input': '$results',
                            'as': 'result',
                            'cond': {
                                '$gte': ['$$result.score', {'$multiply': ['$maxScore', 0.6]}]
                            }
                        }
                    }
                }
            },
            {
                '$unwind': '$results'
            },
            {
                '$replaceRoot': {
                    'newRoot': '$results'
                }
            }
        ])



        return list(results)

    def close_connection(self):
        self.mongodb_client.close()

# Verify connection to MongoDB
try:
    client = AtlasClient(atlas_uri, dbname)
    client.ping()
    print("Connected to MongoDB successfully.")
except Exception as e:
    print(f"Error connecting to MongoDB: {e}")

# Collections
users = client.get_collection('user')
products = client.get_collection('MKSN')

@app.route('/')
def home():
    return render_template('login-signup.html')

@app.route('/login-signup')
def login_signup():
    return render_template('login-signup.html')

@app.route('/dashboard')
def dashboard():
    if 'user' in session:
        return render_template('dashboard.html')
    else:
        return redirect(url_for('login_signup'))

@app.route('/search_page')
def search_page():
    if 'user' in session:
        return render_template('search.html')
    else:
        return redirect(url_for('login_signup'))

@app.route('/AIsearch')
def AIsearch():
    if 'user' in session:
        return render_template('AIsearch.html')
    else:
        return redirect(url_for('login_signup'))   

@app.route('/search_data', methods=['GET'])
def search_data():
    if 'user' in session:
        return jsonify({
            'success': True,
            'firstname': session.get('firstname'),
            'lastname': session.get('lastname'),
            'role': session.get('role')
        })
    else:
        return jsonify({'success': False}), 401

@app.route('/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email').strip()
    password = data.get('password').strip()

    if not email or not password:
        return jsonify({'error': 'Email and password cannot be empty'}), 400

    user = users.find_one({'email': email})
    if user and check_password_hash(user['password'], password):
        session['user'] = str(user['_id'])
        session['firstname'] = user['firstname']
        session['lastname'] = user['lastname']
        session['role'] = user['role']
        session.permanent = True
        return jsonify({'message': 'Login successful', 'redirect': url_for('dashboard')}), 200
    else:
        return jsonify({'error': 'Invalid email or password'}), 401

@app.route('/signup', methods=['POST'])
def signup():
    data = request.json
    firstname = data.get('firstname', '').strip()
    lastname = data.get('lastname', '').strip()
    email = data.get('email', '').strip()
    password = data.get('password', '').strip()
    access_key = data.get('accessKey', '').strip()
    role = data.get('role', '').strip()

    if not firstname or not lastname or not email or not password or not access_key or not role:
        return jsonify({'error': 'All fields are required'}), 400

    if not re.match(r"[^@]+@[^@]+\.[^@]+", email):
        return jsonify({'error': 'Invalid email address'}), 400

    # Validate access key
    tz = pytz.timezone('America/Winnipeg')
    now = datetime.now(tz)
    expected_key = now.strftime('%H%M')
    if access_key != expected_key:
        return jsonify({'error': 'Invalid access key'}), 400

    if users.find_one({'email': email}):
        return jsonify({'error': 'User already exists'}), 400

    hashed_password = generate_password_hash(password)
    new_user = {
        'firstname': firstname,
        'lastname': lastname,
        'email': email,
        'password': hashed_password,
        'role': role
    }
    users.insert_one(new_user)
    return jsonify({'message': 'User registered', 'redirect': url_for('search_page')}), 201

@app.route('/search', methods=['POST'])
def perform_search():
    if 'user' in session:
        data = request.json
        keyword = data.get('keyword').strip()

        if not keyword:
            return jsonify({'results': []})

        # Perform the text search using AtlasClient
        results = client.text_search(collection_name, index_name, keyword)
        
        if not results:
            return jsonify({'results': []})
        else:
            search_results = []
            for item in results:
                search_results.append({
                    'id': str(item['_id']),
                    'score': item['score'],
                    'name': item.get('name'), 
                    'vendor': item.get('vendor'),
                    'generic_name': item.get('generic_name'),
                    'strength': item.get('strength'),
                    'size': item.get('size'),
                    'form': item.get('form'),
                    'Price': item.get('Price'),
                    'inventory': item.get('inventory'),
                    'DIN/NPN': item.get('DIN/NPN'),
                    'status': item.get('status'),
                    'special_handling': item.get('special_handling'),
                    'narcotic': item.get('narcotic'),
                    'dating': item.get('dating'),
                    'GST': item.get('GST'),
                    'PST': item.get('PST'),
                    'narc_tel': item.get('narc_tel'),
                    'formulary': item.get('formulary'),
                    'expiry_date': item.get('expiry_date'),
                    'GTIN/UPC_UN':item['GTIN/UPC_UN'],
                    'GTIN/UPC_CS':item['GTIN/UPC_CS'],
                    'measurements':item.get('measurements'),
                    'specials':item.get('specials'),
                    'item#':item.get('item#'),
                    'quantity/case':item.get('quantity/case'),
                    'drug_schedule':item.get('drug_schedule'),
                    'therapeutic_class':item.get('therapeutic_class'),
                    'product_family_group':item.get('product_family_group'),
                    'item_class':item.get('item_class'),
                    'AIG#':item.get('AIG#'),
                    'active_ingredients':item.get('active_ingredients'),
                    'additional_info':item.get('additional_info')
                })
            return jsonify({'results': search_results})
    else:
        return jsonify({'error': 'Unauthorized'}), 401

@app.route('/logout', methods=['POST'])
def logout():
    session.pop('user', None)
    session.pop('firstname', None)
    session.pop('lastname', None)
    session.pop('role', None)
    return 'Logout successful', 200

@app.route('/spell-check', methods=['POST'])
def spell_check():
    data = request.json
    text = data.get('text')
    # use spell() function to get spelling suggestions
    spell = Speller(lang='en')
    after_spell = spell(text)
    # check these two are same or not
    if after_spell == text:
        return jsonify({'suggestions': []})
    else:
        return jsonify({'suggestions': [after_spell]})
    
@app.route('/get_user_info', methods=['GET'])
def get_user_info():
    if 'user' in session:
        return jsonify({
            'success': True,
            'firstname': session.get('firstname'),
            'lastname': session.get('lastname'),
            'role': session.get('role')
        })
    else:
        return jsonify({'success': False}), 401

@app.route('/openai-search', methods=['POST'])
def openai_search():
    if 'user' in session:
        data = request.json
        query = data.get('query').strip()

        if not query:
            return jsonify({'results': []})

        # Call OpenAI API
        response = openai.ChatCompletion.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are a drug company search assistant. In the db have _id,  name,  status,  DIN/NPN,  vendor,  generic_name,  strength,  size,  form,  special_handling,  narcotic,  inventory,  Price,  dating,  GST,  PST,  narc_tel, formulary,  expiry_date,  status_date,  GTIN/UPC_UN,  GTIN/UPC_CS,  measurements,  specials,  item#, quantity/case, drug_schedule,  therapeutic_class,  product_family_group,  item_class,  AIG#. provide the close result that u found in the db, don't provide the query or how to do it, just provide result"},
                {"role": "user", "content": f"Extract the most relevant search item from this input for MongoDB query: '{message}'"}
            ]
        )

        results = []
        if response and 'choices' in response:
            for choice in response['choices']:
                results.append({
                    'title': 'Search Result',  # Customize this based on your DB fields
                    'description': choice['text']
                })

        return jsonify({'results': results})
    else:
        return jsonify({'error': 'Unauthorized'}), 401


@app.route('/css/<path:path>')
def send_css(path):
    return send_from_directory(os.path.join(app.static_folder, 'css'), path)

@app.route('/js/<path:path>')
def send_js(path):
    return send_from_directory(os.path.join(app.static_folder, 'js'), path)

@app.route('/images/<path:path>')
def send_images(path):
    return send_from_directory(os.path.join(app.static_folder, 'images'), path)

def shutdown_server():
    func = request.environ.get('werkzeug.server.shutdown')
    if func is None:
        raise RuntimeError('Not running with the Werkzeug Server')
    func()

def signal_handler(sig, frame):
    print('Shutting down server...')
    sys.exit(0)

if __name__ == '__main__':
    signal.signal(signal.SIGINT, signal_handler)
    app.run()
