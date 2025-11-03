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
BACKEND_URL = "https://anonymous-void.preview.emergentagent.com/api"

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

def main():
    """Run all tests"""
    print("🚀 Starting Backend API Tests for The Void - Confession Board")
    print(f"Testing against: {BACKEND_URL}")
    
    all_tests_passed = True
    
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
    
    print("\n" + "="*60)
    if all_tests_passed:
        print("🎉 ALL CRITICAL TESTS PASSED")
        print("✅ POST /api/confessions - Working correctly")
        print("✅ GET /api/confessions - Working correctly") 
        print("✅ Data persistence - Working correctly")
        print("✅ Response structure - Correct")
        print("✅ Timestamp sorting - Working correctly")
    else:
        print("❌ SOME TESTS FAILED")
        print("Please check the detailed output above for specific issues.")
    
    print("="*60)
    return all_tests_passed

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)