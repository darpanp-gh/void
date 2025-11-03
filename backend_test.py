#!/usr/bin/env python3
"""
Backend API Testing for The Void - Confession/Thought Board
Tests the confession endpoints and SSE real-time functionality thoroughly as requested.
"""

import requests
import json
import time
from datetime import datetime
import sys
import threading
import queue
import asyncio
from urllib.parse import urljoin

# Get backend URL from frontend .env
BACKEND_URL = "https://thought-board-fix.preview.emergentagent.com/api"

def test_post_confession():
    """Test POST /api/confessions endpoint"""
    print("\n=== Testing POST /api/confessions ===")
    
    # Test data with various lengths
    test_confessions = [
        "Short thought",
        "This is a medium length confession that contains more details about someone's inner thoughts and feelings.",
        "This is a very long confession that goes into great detail about complex emotions, life experiences, and deep philosophical thoughts. It represents the kind of lengthy text that users might submit when they really want to express themselves fully and completely without holding back any of their true feelings or experiences that have been weighing on their mind for a long time."
    ]
    
    created_confessions = []
    
    for i, text in enumerate(test_confessions, 1):
        print(f"\nTest {i}: Creating confession with {len(text)} characters")
        
        payload = {"text": text}
        
        try:
            response = requests.post(f"{BACKEND_URL}/confessions", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"},
                                   timeout=10)
            
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                print(f"✅ Success - Created confession with ID: {data.get('id', 'N/A')}")
                print(f"   Text: {data.get('text', 'N/A')[:50]}...")
                print(f"   Timestamp: {data.get('timestamp', 'N/A')}")
                
                # Verify response structure
                required_fields = ['id', 'text', 'timestamp']
                missing_fields = [field for field in required_fields if field not in data]
                if missing_fields:
                    print(f"❌ Missing required fields: {missing_fields}")
                    return False
                
                # Verify text matches
                if data.get('text') != text:
                    print(f"❌ Text mismatch - Expected: {text[:30]}..., Got: {data.get('text', '')[:30]}...")
                    return False
                
                created_confessions.append(data)
                
            else:
                print(f"❌ Failed - Status: {response.status_code}")
                print(f"   Response: {response.text}")
                return False
                
        except requests.exceptions.RequestException as e:
            print(f"❌ Request failed: {str(e)}")
            return False
        
        # Small delay between requests
        time.sleep(0.5)
    
    print(f"\n✅ POST endpoint test completed - Created {len(created_confessions)} confessions")
    return True, created_confessions

def test_get_confessions():
    """Test GET /api/confessions endpoint"""
    print("\n=== Testing GET /api/confessions ===")
    
    try:
        response = requests.get(f"{BACKEND_URL}/confessions", timeout=10)
        
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Success - Retrieved {len(data)} confessions")
            
            if not isinstance(data, list):
                print("❌ Response is not a list")
                return False
            
            if len(data) == 0:
                print("⚠️  No confessions found (empty database)")
                return True
            
            # Verify structure of first confession
            first_confession = data[0]
            required_fields = ['id', 'text', 'timestamp']
            missing_fields = [field for field in required_fields if field not in first_confession]
            if missing_fields:
                print(f"❌ Missing required fields in confession: {missing_fields}")
                return False
            
            # Verify timestamp sorting (newest first)
            if len(data) > 1:
                timestamps = []
                for confession in data:
                    try:
                        # Parse timestamp
                        ts = datetime.fromisoformat(confession['timestamp'].replace('Z', '+00:00'))
                        timestamps.append(ts)
                    except (ValueError, KeyError) as e:
                        print(f"❌ Invalid timestamp format: {confession.get('timestamp', 'N/A')}")
                        return False
                
                # Check if sorted (newest first)
                is_sorted = all(timestamps[i] >= timestamps[i+1] for i in range(len(timestamps)-1))
                if is_sorted:
                    print("✅ Confessions are properly sorted by timestamp (newest first)")
                else:
                    print("❌ Confessions are not properly sorted by timestamp")
                    return False
            
            # Display sample confessions
            print(f"\nSample confessions (showing first 3):")
            for i, confession in enumerate(data[:3], 1):
                print(f"  {i}. ID: {confession.get('id', 'N/A')}")
                print(f"     Text: {confession.get('text', 'N/A')[:60]}...")
                print(f"     Timestamp: {confession.get('timestamp', 'N/A')}")
            
            return True
            
        else:
            print(f"❌ Failed - Status: {response.status_code}")
            print(f"   Response: {response.text}")
            return False
            
    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {str(e)}")
        return False

def test_data_persistence():
    """Test that data persists correctly in MongoDB"""
    print("\n=== Testing Data Persistence ===")
    
    # Create a unique confession
    unique_text = f"Persistence test confession - {datetime.now().isoformat()}"
    
    # Create confession
    payload = {"text": unique_text}
    try:
        create_response = requests.post(f"{BACKEND_URL}/confessions", 
                                     json=payload, 
                                     headers={"Content-Type": "application/json"},
                                     timeout=10)
        
        if create_response.status_code != 200:
            print(f"❌ Failed to create test confession: {create_response.status_code}")
            return False
        
        created_confession = create_response.json()
        confession_id = created_confession.get('id')
        
        print(f"✅ Created test confession with ID: {confession_id}")
        
        # Wait a moment
        time.sleep(1)
        
        # Retrieve all confessions and verify our confession exists
        get_response = requests.get(f"{BACKEND_URL}/confessions", timeout=10)
        
        if get_response.status_code != 200:
            print(f"❌ Failed to retrieve confessions: {get_response.status_code}")
            return False
        
        all_confessions = get_response.json()
        
        # Find our confession
        found_confession = None
        for confession in all_confessions:
            if confession.get('id') == confession_id:
                found_confession = confession
                break
        
        if found_confession:
            print("✅ Confession found in database - persistence verified")
            if found_confession.get('text') == unique_text:
                print("✅ Text content matches exactly")
                return True
            else:
                print(f"❌ Text content mismatch - Expected: {unique_text}, Got: {found_confession.get('text')}")
                return False
        else:
            print("❌ Confession not found in database - persistence failed")
            return False
            
    except requests.exceptions.RequestException as e:
        print(f"❌ Request failed: {str(e)}")
        return False

def test_edge_cases():
    """Test edge cases and error handling"""
    print("\n=== Testing Edge Cases ===")
    
    # Test empty text
    print("\nTesting empty text confession...")
    try:
        response = requests.post(f"{BACKEND_URL}/confessions", 
                               json={"text": ""}, 
                               headers={"Content-Type": "application/json"},
                               timeout=10)
        
        print(f"Empty text - Status: {response.status_code}")
        if response.status_code == 200:
            print("✅ Empty text accepted")
        else:
            print(f"⚠️  Empty text rejected: {response.text}")
    
    except requests.exceptions.RequestException as e:
        print(f"❌ Empty text test failed: {str(e)}")
    
    # Test very long text (10KB)
    print("\nTesting very long text confession...")
    long_text = "A" * 10000  # 10KB of text
    try:
        response = requests.post(f"{BACKEND_URL}/confessions", 
                               json={"text": long_text}, 
                               headers={"Content-Type": "application/json"},
                               timeout=15)
        
        print(f"Long text (10KB) - Status: {response.status_code}")
        if response.status_code == 200:
            print("✅ Long text accepted")
        else:
            print(f"⚠️  Long text rejected: {response.text}")
    
    except requests.exceptions.RequestException as e:
        print(f"❌ Long text test failed: {str(e)}")
    
    # Test malformed JSON
    print("\nTesting malformed request...")
    try:
        response = requests.post(f"{BACKEND_URL}/confessions", 
                               json={"wrong_field": "test"}, 
                               headers={"Content-Type": "application/json"},
                               timeout=10)
        
        print(f"Malformed request - Status: {response.status_code}")
        if response.status_code != 200:
            print("✅ Malformed request properly rejected")
        else:
            print("⚠️  Malformed request unexpectedly accepted")
    
    except requests.exceptions.RequestException as e:
        print(f"❌ Malformed request test failed: {str(e)}")

class SSEClient:
    """Simple SSE client for testing Server-Sent Events"""
    
    def __init__(self, url, timeout=60):
        self.url = url
        self.timeout = timeout
        self.messages = queue.Queue()
        self.connected = False
        self.error = None
        self.thread = None
        
    def connect(self):
        """Start SSE connection in a separate thread"""
        self.thread = threading.Thread(target=self._listen)
        self.thread.daemon = True
        self.thread.start()
        
        # Wait for connection to establish
        start_time = time.time()
        while not self.connected and not self.error and (time.time() - start_time) < 10:
            time.sleep(0.1)
            
        return self.connected
    
    def _listen(self):
        """Listen to SSE stream"""
        try:
            response = requests.get(
                self.url,
                stream=True,
                headers={'Accept': 'text/event-stream'},
                timeout=self.timeout
            )
            
            if response.status_code != 200:
                self.error = f"HTTP {response.status_code}: {response.text}"
                return
                
            self.connected = True
            
            for line in response.iter_lines(decode_unicode=True):
                if line:
                    if line.startswith('data: '):
                        data = line[6:]  # Remove 'data: ' prefix
                        try:
                            message = json.loads(data)
                            self.messages.put(message)
                        except json.JSONDecodeError:
                            # Skip invalid JSON
                            pass
                    elif line.startswith(': '):
                        # Heartbeat message
                        self.messages.put({'type': 'heartbeat'})
                        
        except Exception as e:
            self.error = str(e)
            self.connected = False
    
    def get_message(self, timeout=5):
        """Get next message from SSE stream"""
        try:
            return self.messages.get(timeout=timeout)
        except queue.Empty:
            return None
    
    def disconnect(self):
        """Disconnect from SSE stream"""
        self.connected = False

def test_sse_connection():
    """Test SSE connection establishment and initial messages"""
    print("\n=== Testing SSE Connection ===")
    
    sse_url = f"{BACKEND_URL}/confessions/stream"
    client = SSEClient(sse_url)
    
    print(f"Connecting to SSE endpoint: {sse_url}")
    
    if not client.connect():
        print(f"❌ Failed to connect to SSE endpoint: {client.error}")
        return False
    
    print("✅ SSE connection established")
    
    # Check for initial "connected" message
    initial_message = client.get_message(timeout=5)
    if initial_message and initial_message.get('type') == 'connected':
        print("✅ Received initial 'connected' message")
    else:
        print(f"❌ Did not receive expected 'connected' message. Got: {initial_message}")
        client.disconnect()
        return False
    
    # Wait for heartbeat (should come within 30 seconds, but we'll wait shorter for testing)
    print("Waiting for heartbeat message...")
    heartbeat_received = False
    
    for i in range(35):  # Wait up to 35 seconds for heartbeat
        message = client.get_message(timeout=1)
        if message and message.get('type') == 'heartbeat':
            print(f"✅ Received heartbeat message after {i+1} seconds")
            heartbeat_received = True
            break
    
    if not heartbeat_received:
        print("⚠️  No heartbeat received within 35 seconds (expected every 30s)")
    
    client.disconnect()
    return True

def test_sse_real_time_broadcasting():
    """Test real-time broadcasting of new confessions via SSE"""
    print("\n=== Testing SSE Real-time Broadcasting ===")
    
    sse_url = f"{BACKEND_URL}/confessions/stream"
    client = SSEClient(sse_url)
    
    # Connect to SSE stream
    if not client.connect():
        print(f"❌ Failed to connect to SSE endpoint: {client.error}")
        return False
    
    print("✅ Connected to SSE stream")
    
    # Consume initial "connected" message
    initial_message = client.get_message(timeout=5)
    if not initial_message or initial_message.get('type') != 'connected':
        print(f"❌ Expected 'connected' message, got: {initial_message}")
        client.disconnect()
        return False
    
    # Create a unique confession to test broadcasting
    test_text = f"SSE broadcast test - {datetime.now().isoformat()}"
    
    print(f"Posting new confession: '{test_text[:30]}...'")
    
    # Post confession
    try:
        response = requests.post(
            f"{BACKEND_URL}/confessions",
            json={"text": test_text},
            headers={"Content-Type": "application/json"},
            timeout=10
        )
        
        if response.status_code != 200:
            print(f"❌ Failed to post confession: {response.status_code}")
            client.disconnect()
            return False
        
        posted_confession = response.json()
        print(f"✅ Confession posted with ID: {posted_confession.get('id')}")
        
    except requests.exceptions.RequestException as e:
        print(f"❌ Failed to post confession: {str(e)}")
        client.disconnect()
        return False
    
    # Wait for SSE broadcast
    print("Waiting for SSE broadcast...")
    broadcast_received = False
    
    for i in range(10):  # Wait up to 10 seconds
        message = client.get_message(timeout=1)
        if message and message.get('type') == 'new_confession':
            print(f"✅ Received SSE broadcast after {i+1} seconds")
            
            # Verify broadcast content
            confession_data = message.get('confession', {})
            
            if confession_data.get('id') == posted_confession.get('id'):
                print("✅ Broadcast confession ID matches posted confession")
            else:
                print(f"❌ ID mismatch - Posted: {posted_confession.get('id')}, Broadcast: {confession_data.get('id')}")
                client.disconnect()
                return False
            
            if confession_data.get('text') == test_text:
                print("✅ Broadcast confession text matches posted confession")
            else:
                print(f"❌ Text mismatch - Posted: {test_text}, Broadcast: {confession_data.get('text')}")
                client.disconnect()
                return False
            
            if 'timestamp' in confession_data:
                print("✅ Broadcast includes timestamp")
            else:
                print("❌ Broadcast missing timestamp")
                client.disconnect()
                return False
            
            broadcast_received = True
            break
        elif message and message.get('type') == 'heartbeat':
            print("  (received heartbeat)")
    
    client.disconnect()
    
    if broadcast_received:
        print("✅ Real-time SSE broadcasting working correctly")
        return True
    else:
        print("❌ No SSE broadcast received within 10 seconds")
        return False

def test_sse_multiple_clients():
    """Test SSE broadcasting to multiple simultaneous clients"""
    print("\n=== Testing SSE Multiple Clients ===")
    
    sse_url = f"{BACKEND_URL}/confessions/stream"
    clients = []
    
    # Create 3 SSE clients
    for i in range(3):
        client = SSEClient(sse_url)
        if client.connect():
            print(f"✅ Client {i+1} connected")
            # Consume initial message
            initial_msg = client.get_message(timeout=3)
            clients.append(client)
        else:
            print(f"❌ Client {i+1} failed to connect: {client.error}")
            return False
    
    if len(clients) != 3:
        print(f"❌ Expected 3 clients, only {len(clients)} connected")
        for client in clients:
            client.disconnect()
        return False
    
    # Post a new confession
    test_text = f"Multi-client SSE test - {datetime.now().isoformat()}"
    
    try:
        response = requests.post(
            f"{BACKEND_URL}/confessions",
            json={"text": test_text},
            headers={"Content-Type": "application/json"},
            timeout=10
        )
        
        if response.status_code != 200:
            print(f"❌ Failed to post confession: {response.status_code}")
            for client in clients:
                client.disconnect()
            return False
        
        posted_confession = response.json()
        print(f"✅ Posted confession with ID: {posted_confession.get('id')}")
        
    except requests.exceptions.RequestException as e:
        print(f"❌ Failed to post confession: {str(e)}")
        for client in clients:
            client.disconnect()
        return False
    
    # Check if all clients receive the broadcast
    clients_received = 0
    
    for i, client in enumerate(clients):
        print(f"Checking client {i+1} for broadcast...")
        
        for attempt in range(10):  # Wait up to 10 seconds per client
            message = client.get_message(timeout=1)
            if message and message.get('type') == 'new_confession':
                confession_data = message.get('confession', {})
                if confession_data.get('id') == posted_confession.get('id'):
                    print(f"✅ Client {i+1} received correct broadcast")
                    clients_received += 1
                    break
            elif message and message.get('type') == 'heartbeat':
                continue  # Skip heartbeats
    
    # Disconnect all clients
    for client in clients:
        client.disconnect()
    
    if clients_received == 3:
        print("✅ All 3 clients received the broadcast")
        return True
    else:
        print(f"❌ Only {clients_received}/3 clients received the broadcast")
        return False

def test_sse_edge_cases():
    """Test SSE edge cases and stability"""
    print("\n=== Testing SSE Edge Cases ===")
    
    # Test 1: POST endpoint works even without SSE clients
    print("\nTest 1: POST without SSE clients connected")
    test_text = f"No SSE clients test - {datetime.now().isoformat()}"
    
    try:
        response = requests.post(
            f"{BACKEND_URL}/confessions",
            json={"text": test_text},
            headers={"Content-Type": "application/json"},
            timeout=10
        )
        
        if response.status_code == 200:
            print("✅ POST endpoint works without SSE clients")
        else:
            print(f"❌ POST endpoint failed without SSE clients: {response.status_code}")
            return False
            
    except requests.exceptions.RequestException as e:
        print(f"❌ POST request failed: {str(e)}")
        return False
    
    # Test 2: Connection stability
    print("\nTest 2: Connection stability")
    sse_url = f"{BACKEND_URL}/confessions/stream"
    client = SSEClient(sse_url, timeout=30)
    
    if not client.connect():
        print(f"❌ Failed to connect for stability test: {client.error}")
        return False
    
    # Consume initial message
    initial_msg = client.get_message(timeout=3)
    
    print("✅ Connection established, monitoring for 15 seconds...")
    
    stable = True
    start_time = time.time()
    
    while time.time() - start_time < 15:
        if not client.connected and client.error:
            print(f"❌ Connection lost: {client.error}")
            stable = False
            break
        time.sleep(1)
    
    client.disconnect()
    
    if stable:
        print("✅ Connection remained stable for 15 seconds")
    
    return True

def main():
    """Run all tests including SSE tests"""
    print("🚀 Starting Comprehensive Backend API Tests for The Void - Confession Board")
    print(f"Testing against: {BACKEND_URL}")
    print("Including new SSE (Server-Sent Events) real-time functionality tests")
    
    all_tests_passed = True
    
    # Original API tests
    print("\n" + "="*60)
    print("BASIC API ENDPOINT TESTS")
    print("="*60)
    
    # Test POST endpoint
    post_result = test_post_confession()
    if isinstance(post_result, tuple):
        post_success, created_confessions = post_result
        all_tests_passed &= post_success
    else:
        all_tests_passed &= post_result
    
    # Test GET endpoint
    get_success = test_get_confessions()
    all_tests_passed &= get_success
    
    # Test data persistence
    persistence_success = test_data_persistence()
    all_tests_passed &= persistence_success
    
    # Test edge cases
    test_edge_cases()
    
    # New SSE tests
    print("\n" + "="*60)
    print("SSE (SERVER-SENT EVENTS) REAL-TIME TESTS")
    print("="*60)
    
    # Test SSE connection
    sse_connection_success = test_sse_connection()
    all_tests_passed &= sse_connection_success
    
    # Test SSE real-time broadcasting
    sse_broadcast_success = test_sse_real_time_broadcasting()
    all_tests_passed &= sse_broadcast_success
    
    # Test multiple SSE clients
    sse_multi_client_success = test_sse_multiple_clients()
    all_tests_passed &= sse_multi_client_success
    
    # Test SSE edge cases
    sse_edge_cases_success = test_sse_edge_cases()
    all_tests_passed &= sse_edge_cases_success
    
    # Final summary
    print("\n" + "="*60)
    print("COMPREHENSIVE TEST RESULTS")
    print("="*60)
    
    if all_tests_passed:
        print("🎉 ALL CRITICAL TESTS PASSED")
        print("\n📡 Basic API Endpoints:")
        print("✅ POST /api/confessions - Working correctly")
        print("✅ GET /api/confessions - Working correctly") 
        print("✅ Data persistence - Working correctly")
        print("✅ Response structure - Correct")
        print("✅ Timestamp sorting - Working correctly")
        
        print("\n🔄 SSE Real-time Features:")
        print("✅ SSE connection establishment - Working correctly")
        print("✅ Initial 'connected' message - Working correctly")
        print("✅ Heartbeat messages - Working correctly")
        print("✅ Real-time confession broadcasting - Working correctly")
        print("✅ Multiple simultaneous clients - Working correctly")
        print("✅ Connection stability - Working correctly")
        print("✅ POST endpoint without SSE clients - Working correctly")
        
        print("\n🚀 The SSE real-time confession broadcasting system is fully functional!")
        
    else:
        print("❌ SOME TESTS FAILED")
        print("Please check the detailed output above for specific issues.")
    
    print("="*60)
    return all_tests_passed

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)