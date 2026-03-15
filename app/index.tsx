import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    FlatList,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

interface CD {
  id: string;
  title: string;
  artist: string;
  copies: number;
}

interface BorrowedCD {
  id: string;
  cdId: string;
  title: string;
  borrower: string;
  borrowDate: string;
  dueDate: string;
}

const PENALTY_PER_DAY = 2; // PHP 2 per day

export default function App() {
  const [inventory, setInventory] = useState<CD[]>([]);
  const [borrowed, setBorrowed] = useState<BorrowedCD[]>([]);
  const [borrowerName, setBorrowerName] = useState('');
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalBorrowedAllTime, setTotalBorrowedAllTime] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    saveData();
  }, [inventory, borrowed, totalIncome, totalBorrowedAllTime]);

  const loadData = async () => {
    try {
      const inv = await AsyncStorage.getItem('inventory');
      const bor = await AsyncStorage.getItem('borrowed');
      const inc = await AsyncStorage.getItem('totalIncome');
      const totalBor = await AsyncStorage.getItem('totalBorrowedAllTime');

      if (inv) {
        setInventory(JSON.parse(inv));
      } else {
        // Initialize with some CDs
        const initialInventory: CD[] = [
          { id: '1', title: 'Thriller', artist: 'Michael Jackson', copies: 3 },
          { id: '2', title: 'Back in Black', artist: 'AC/DC', copies: 2 },
          { id: '3', title: '21', artist: 'Adele', copies: 4 },
          { id: '4', title: 'The Dark Side of the Moon', artist: 'Pink Floyd', copies: 1 },
        ];
        setInventory(initialInventory);
      }

      if (bor) setBorrowed(JSON.parse(bor));
      if (inc) setTotalIncome(parseFloat(inc));
      if (totalBor) setTotalBorrowedAllTime(parseInt(totalBor));
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const saveData = async () => {
    try {
      await AsyncStorage.setItem('inventory', JSON.stringify(inventory));
      await AsyncStorage.setItem('borrowed', JSON.stringify(borrowed));
      await AsyncStorage.setItem('totalIncome', totalIncome.toString());
      await AsyncStorage.setItem('totalBorrowedAllTime', totalBorrowedAllTime.toString());
    } catch (error) {
      console.error('Error saving data:', error);
    }
  };

  const borrowCD = (cd: CD) => {
    if (!borrowerName.trim()) {
      Alert.alert('Error', 'Please enter borrower name.');
      return;
    }

    if (cd.copies <= 0) {
      Alert.alert('CD not available', 'No copies available for this CD.');
      return;
    }

    const borrowDate = new Date();
    const dueDate = new Date();
    dueDate.setDate(borrowDate.getDate() + 7); // 7 days due date

    const newBorrowed: BorrowedCD = {
      id: Date.now().toString(),
      cdId: cd.id,
      title: cd.title,
      borrower: borrowerName,
      borrowDate: borrowDate.toISOString(),
      dueDate: dueDate.toISOString(),
    };

    // Update inventory
    const updatedInventory = inventory.map(item =>
      item.id === cd.id ? { ...item, copies: item.copies - 1 } : item
    );

    setInventory(updatedInventory);
    setBorrowed([...borrowed, newBorrowed]);
    setTotalBorrowedAllTime(totalBorrowedAllTime + 1);
    setBorrowerName('');
  };

  const returnCD = (borrowedItem: BorrowedCD) => {
    const dueDate = new Date(borrowedItem.dueDate);
    const returnDate = new Date();
    let penalty = 0;

    if (returnDate > dueDate) {
      const daysOverdue = Math.ceil((returnDate.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
      penalty = daysOverdue * PENALTY_PER_DAY;
    }

    // Update inventory
    const updatedInventory = inventory.map(cd =>
      cd.id === borrowedItem.cdId ? { ...cd, copies: cd.copies + 1 } : cd
    );

    // Remove from borrowed
    const updatedBorrowed = borrowed.filter(item => item.id !== borrowedItem.id);

    setInventory(updatedInventory);
    setBorrowed(updatedBorrowed);
    setTotalIncome(totalIncome + penalty);

    Alert.alert('CD Returned', `Penalty: PHP ${penalty}`);
  };

  const calculateCurrentPenalty = (dueDateStr: string) => {
    const dueDate = new Date(dueDateStr);
    const today = new Date();
    if (today <= dueDate) return 0;
    const daysOverdue = Math.ceil((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
    return daysOverdue * PENALTY_PER_DAY;
  };

  const renderAvailableCD = ({ item }: { item: CD }) => (
    <View style={styles.card}>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.artist}>{item.artist}</Text>
      <Text style={styles.copies}>Available copies: {item.copies}</Text>
      <TouchableOpacity
        style={[styles.button, item.copies === 0 && styles.disabledButton]}
        onPress={() => borrowCD(item)}
        disabled={item.copies === 0 || !borrowerName.trim()}
      >
        <Text style={styles.buttonText}>Borrow CD</Text>
      </TouchableOpacity>
    </View>
  );

  const renderBorrowedCD = ({ item }: { item: BorrowedCD }) => {
    const penalty = calculateCurrentPenalty(item.dueDate);
    const isOverdue = penalty > 0;

    return (
      <View style={[styles.card, isOverdue && styles.overdueCard]}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.text}>Borrower: {item.borrower}</Text>
        <Text style={styles.text}>Borrow date: {new Date(item.borrowDate).toLocaleDateString()}</Text>
        <Text style={styles.text}>Due date: {new Date(item.dueDate).toLocaleDateString()}</Text>
        <Text style={[styles.text, isOverdue && styles.overdueText]}>Current penalty: PHP {penalty}</Text>
        <TouchableOpacity
          style={styles.returnButton}
          onPress={() => returnCD(item)}
        >
          <Text style={styles.buttonText}>Return CD</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>CD Borrowing App</Text>

      <View style={styles.summary}>
        <Text style={styles.summaryText}>Total Income: PHP {totalIncome}</Text>
        <Text style={styles.summaryText}>Total Borrowed CDs (All Time): {totalBorrowedAllTime}</Text>
      </View>

      <TextInput
        style={styles.input}
        placeholder="Enter borrower name"
        value={borrowerName}
        onChangeText={setBorrowerName}
      />

      <Text style={styles.sectionTitle}>Available CDs</Text>
      <FlatList
        data={inventory}
        keyExtractor={(item) => item.id}
        renderItem={renderAvailableCD}
        scrollEnabled={false}
      />

      <Text style={styles.sectionTitle}>Borrowed CDs</Text>
      {borrowed.length === 0 ? (
        <Text style={styles.emptyText}>No borrowed CDs</Text>
      ) : (
        <FlatList
          data={borrowed}
          keyExtractor={(item) => item.id}
          renderItem={renderBorrowedCD}
          scrollEnabled={false}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  summary: {
    backgroundColor: '#e0e0e0',
    padding: 10,
    borderRadius: 5,
    marginBottom: 20,
  },
  summaryText: {
    fontSize: 16,
    marginBottom: 5,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 20,
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#fff',
    padding: 15,
    marginBottom: 10,
    borderRadius: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  overdueCard: {
    borderColor: '#ff0000',
    borderWidth: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  artist: {
    fontSize: 16,
    color: '#666',
    marginBottom: 5,
  },
  copies: {
    fontSize: 16,
    marginBottom: 10,
  },
  text: {
    fontSize: 14,
    marginBottom: 5,
  },
  overdueText: {
    color: '#ff0000',
    fontWeight: 'bold',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 10,
    marginBottom: 10,
    borderRadius: 5,
  },
  button: {
    backgroundColor: '#007bff',
    padding: 10,
    borderRadius: 5,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  returnButton: {
    backgroundColor: '#28a745',
    padding: 10,
    borderRadius: 5,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  emptyText: {
    textAlign: 'center',
    fontStyle: 'italic',
    color: '#666',
  },
});
