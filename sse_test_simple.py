#!/usr/bin/env python3
"""
Simple SSE Test to verify Server-Sent Events functionality
"""

import requests
import json
import time
import threading
import queue

BACKEND_URL = "https://thought-board-fix.preview.emergentagent.com/api"

def test_sse_basic():
    """Basic SSE functionality test"""
    print("🔄 Testing SSE Basic Functionality")
    
    # Test SSE connection
    sse_url = f"{BACKEND_URL}/confessions/stream"
    
    try:
        response = requests.get(sse_url, stream=True, headers={'Accept': 'text/event-stream'}, timeout=10)
        
        if response.status_code != 200:
            print(f"❌ SSE connection failed: {response.status_code}")
            return False
        
        print("✅ SSE connection established")
        
        # Read first few lines
        lines_read = 0
        connected_received = False
        
        for line in response.iter_lines(decode_unicode=True):
            if line and line.startswith('data: '):
                data = line[6:]  # Remove 'data: ' prefix
                try:
                    message = json.loads(data)
                    print(f"📨 Received: {message}")
                    
                    if message.get('type') == 'connected':
                        connected_received = True
                        print("✅ Initial 'connected' message received")
                        break
                        
                except json.JSONDecodeError:
                    pass
            
            lines_read += 1
            if lines_read > 10:  # Prevent infinite loop
                break
        
        return connected_received
        
    except Exception as e:
        print(f"❌ SSE test failed: {str(e)}")
        return False

def test_sse_broadcast():
    """Test SSE broadcasting with new confession"""
    print("\n🔄 Testing SSE Real-time Broadcasting")
    
    messages_received = queue.Queue()
    sse_connected = threading.Event()
    
    def sse_listener():
        try:
            sse_url = f"{BACKEND_URL}/confessions/stream"
            response = requests.get(sse_url, stream=True, headers={'Accept': 'text/event-stream'}, timeout=30)
            
            if response.status_code == 200:
                sse_connected.set()
                
                for line in response.iter_lines(decode_unicode=True):
                    if line and line.startswith('data: '):
                        data = line[6:]
                        try:
                            message = json.loads(data)
                            messages_received.put(message)
                        except json.JSONDecodeError:
                            pass
        except Exception as e:
            print(f"SSE listener error: {e}")
    
    # Start SSE listener
    sse_thread = threading.Thread(target=sse_listener)
    sse_thread.daemon = True
    sse_thread.start()
    
    # Wait for SSE connection
    if not sse_connected.wait(timeout=10):
        print("❌ SSE connection timeout")
        return False
    
    print("✅ SSE listener connected")
    
    # Consume initial "connected" message
    try:
        initial_msg = messages_received.get(timeout=5)
        if initial_msg.get('type') == 'connected':
            print("✅ Initial message consumed")
    except queue.Empty:
        print("⚠️  No initial message received")
    
    # Post a new confession
    test_text = f"SSE broadcast test - {time.time()}"
    
    try:
        response = requests.post(
            f"{BACKEND_URL}/confessions",
            json={"text": test_text},
            headers={"Content-Type": "application/json"},
            timeout=10
        )
        
        if response.status_code != 200:
            print(f"❌ Failed to post confession: {response.status_code}")
            return False
        
        posted_confession = response.json()
        print(f"✅ Posted confession: {posted_confession['id']}")
        
    except Exception as e:
        print(f"❌ Post request failed: {str(e)}")
        return False
    
    # Wait for SSE broadcast
    try:
        broadcast_msg = messages_received.get(timeout=10)
        
        if broadcast_msg.get('type') == 'new_confession':
            confession_data = broadcast_msg.get('confession', {})
            
            if confession_data.get('id') == posted_confession.get('id'):
                print("✅ SSE broadcast received with correct ID")
                print(f"   Text: {confession_data.get('text')}")
                print(f"   Timestamp: {confession_data.get('timestamp')}")
                return True
            else:
                print(f"❌ ID mismatch: {confession_data.get('id')} vs {posted_confession.get('id')}")
                return False
        else:
            print(f"❌ Unexpected message type: {broadcast_msg.get('type')}")
            return False
            
    except queue.Empty:
        print("❌ No SSE broadcast received within 10 seconds")
        return False

def main():
    print("🚀 SSE Functionality Test")
    print(f"Backend URL: {BACKEND_URL}")
    
    # Test basic SSE connection
    basic_test = test_sse_basic()
    
    # Test SSE broadcasting
    broadcast_test = test_sse_broadcast()
    
    print("\n" + "="*50)
    if basic_test and broadcast_test:
        print("🎉 ALL SSE TESTS PASSED")
        print("✅ SSE connection establishment - Working")
        print("✅ Initial 'connected' message - Working")
        print("✅ Real-time confession broadcasting - Working")
    else:
        print("❌ SOME SSE TESTS FAILED")
        print(f"   Basic connection: {'✅' if basic_test else '❌'}")
        print(f"   Real-time broadcast: {'✅' if broadcast_test else '❌'}")
    
    print("="*50)
    return basic_test and broadcast_test

if __name__ == "__main__":
    main()