import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
  Modal,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { MaterialIcons } from "@expo/vector-icons";
import { collection, addDoc, onSnapshot, updateDoc, doc, deleteDoc, query, orderBy } from "firebase/firestore";
import { db } from "../../../firebase/config";

// Función de alerta compatible con web y móvil
const showAlert = (title: string, message: string, onConfirm?: () => void) => {
  if (Platform.OS === 'web') {
    const result = window.confirm(`${title}\n\n${message}`);
    if (result && onConfirm) {
      onConfirm();
    }
  } else {
    Alert.alert(
      title,
      message,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Aceptar", onPress: onConfirm }
      ]
    );
  }
};

// Función para mostrar mensajes simples
const showMessage = (title: string, message: string) => {
  if (Platform.OS === 'web') {
    alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

export default function InventarioScreen() {
  const [nombre, setNombre] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [categoria, setCategoria] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [editCantidad, setEditCantidad] = useState("");

  // Categorías específicas del área de recepción
  const categorias = [
    "Aparatos telefónicos",
    "Computadoras / Equipos de oficina",
    "Productos de limpieza",
    "Llaves y tarjetas",
    "Controles remotos (TV / Aire)",
    "Mobiliario y decoración",
    "Papelería y suministros",
    "Otros"
  ];

  // --- Escuchar cambios con ordenamiento ---
  useEffect(() => {
    const q = query(collection(db, "inventario"), orderBy("fecha", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setItems(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, []);

  // --- Filtrar items ---
  const filteredItems = items.filter(item => {
    const matchesSearch = item.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.categoria.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || item.categoria === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // --- Agregar producto ---
  const handleAdd = async () => {
    if (!nombre.trim() || !cantidad.trim() || !categoria) {
      showMessage("Error", "Completa todos los campos");
      return;
    }

    if (isNaN(parseInt(cantidad)) || parseInt(cantidad) <= 0) {
      showMessage("Error", "La cantidad debe ser un número válido");
      return;
    }

    try {
      await addDoc(collection(db, "inventario"), {
        nombre: nombre.trim(),
        cantidad: parseInt(cantidad),
        categoria,
        fecha: new Date(),
      });
      setNombre("");
      setCantidad("");
      setCategoria("");
      showMessage("Éxito", "Artículo agregado al inventario");
    } catch (error) {
      console.error("Error agregando artículo:", error);
      showMessage("Error", "No se pudo agregar el artículo");
    }
  };

  // --- Abrir modal de edición ---
  const openEditModal = (item: any) => {
    setEditingItem(item);
    setEditCantidad(item.cantidad.toString());
    setEditModalVisible(true);
  };

  // --- Actualizar cantidad ---
  const handleUpdate = async () => {
    if (!editingItem || isNaN(parseInt(editCantidad)) || parseInt(editCantidad) < 0) {
      showMessage("Error", "Cantidad inválida");
      return;
    }

    try {
      await updateDoc(doc(db, "inventario", editingItem.id), {
        cantidad: parseInt(editCantidad)
      });
      setEditModalVisible(false);
      setEditingItem(null);
      setEditCantidad("");
      showMessage("Éxito", "Cantidad actualizada correctamente");
    } catch (error) {
      console.error("Error actualizando cantidad:", error);
      showMessage("Error", "No se pudo actualizar la cantidad");
    }
  };

  // --- Incrementar cantidad rápida ---
  const handleQuickIncrement = async (id: string, currentCantidad: number) => {
    try {
      await updateDoc(doc(db, "inventario", id), {
        cantidad: currentCantidad + 1
      });
    } catch (error) {
      console.error("Error incrementando cantidad:", error);
      showMessage("Error", "No se pudo incrementar la cantidad");
    }
  };

  // --- Decrementar cantidad rápida ---
  const handleQuickDecrement = async (id: string, currentCantidad: number) => {
    if (currentCantidad <= 1) {
      showAlert(
        "Confirmar eliminación",
        "¿Eliminar este artículo del inventario?",
        async () => {
          await handleDelete(id);
        }
      );
      return;
    }

    try {
      await updateDoc(doc(db, "inventario", id), {
        cantidad: currentCantidad - 1
      });
    } catch (error) {
      console.error("Error decrementando cantidad:", error);
      showMessage("Error", "No se pudo decrementar la cantidad");
    }
  };

  // --- Eliminar producto ---
  const handleDelete = async (id: string) => {
    showAlert(
      "Confirmar eliminación",
      "¿Estás seguro de que quieres eliminar este artículo del inventario?",
      async () => {
        try {
          await deleteDoc(doc(db, "inventario", id));
          showMessage("Éxito", "Artículo eliminado correctamente");
        } catch (error) {
          console.error("Error eliminando artículo:", error);
          showMessage("Error", "No se pudo eliminar el artículo");
        }
      }
    );
  };

  // --- Obtener color según cantidad ---
  const getQuantityColor = (cantidad: number) => {
    if (cantidad === 0) return "#f44336";
    if (cantidad <= 5) return "#ff9800";
    return "#4caf50";
  };

  // --- Obtener icono según categoría ---
  const getCategoryIcon = (categoria: string) => {
    switch (categoria) {
      case "Aparatos telefónicos": return "phone";
      case "Computadoras / Equipos de oficina": return "computer";
      case "Productos de limpieza": return "cleaning-services";
      case "Llaves y tarjetas": return "vpn-key";
      case "Controles remotos (TV / Aire)": return "settings-remote";
      case "Mobiliario y decoración": return "weekend";
      case "Papelería y suministros": return "description";
      default: return "inventory";
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <ScrollView style={styles.container}>
        <Text style={styles.header}>📦 Gestión de Inventario</Text>

        {/* Formulario */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Agregar nuevo artículo</Text>

          <TextInput
            style={styles.input}
            placeholder="Nombre del artículo"
            value={nombre}
            onChangeText={setNombre}
          />
          <TextInput
            style={styles.input}
            placeholder="Cantidad"
            keyboardType="numeric"
            value={cantidad}
            onChangeText={setCantidad}
          />

          <View style={styles.pickerWrapper}>
            <Picker
              selectedValue={categoria}
              onValueChange={(itemValue) => setCategoria(itemValue)}
              style={styles.picker}
            >
              <Picker.Item label="Selecciona una categoría" value="" />
              {categorias.map((cat) => (
                <Picker.Item key={cat} label={cat} value={cat} />
              ))}
            </Picker>
          </View>

          <TouchableOpacity style={styles.btnAdd} onPress={handleAdd}>
            <Text style={styles.btnText}>➕ Agregar Artículo</Text>
          </TouchableOpacity>
        </View>

        {/* Filtros y Búsqueda */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Filtros</Text>

          <TextInput
            style={styles.input}
            placeholder="🔍 Buscar por nombre o categoría..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />

          <View style={styles.pickerWrapper}>
            <Picker
              selectedValue={selectedCategory}
              onValueChange={setSelectedCategory}
              style={styles.picker}
            >
              <Picker.Item label="Todas las categorías" value="all" />
              {categorias.map((cat) => (
                <Picker.Item key={cat} label={cat} value={cat} />
              ))}
            </Picker>
          </View>
        </View>

        {/* Estadísticas rápidas */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{items.length}</Text>
            <Text style={styles.statLabel}>Total Artículos</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {items.filter(item => item.cantidad <= 5).length}
            </Text>
            <Text style={styles.statLabel}>Stock Bajo</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>
              {items.filter(item => item.cantidad === 0).length}
            </Text>
            <Text style={styles.statLabel}>Agotados</Text>
          </View>
        </View>

        {/* Lista de Inventario */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Inventario Actual ({filteredItems.length} artículos)
          </Text>

          {filteredItems.length === 0 ? (
            <View style={styles.emptyState}>
              <MaterialIcons name="inventory" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No hay artículos que coincidan</Text>
            </View>
          ) : (
            filteredItems.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <MaterialIcons
                    name={getCategoryIcon(item.categoria)}
                    size={24}
                    color="#00796b"
                  />
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName}>{item.nombre}</Text>
                    <Text style={styles.itemCategory}>{item.categoria}</Text>
                  </View>
                  <Text style={[styles.itemQuantity, { color: getQuantityColor(item.cantidad) }]}>
                    {item.cantidad} unidades
                  </Text>
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.quantityBtn}
                    onPress={() => handleQuickDecrement(item.id, item.cantidad)}
                  >
                    <MaterialIcons name="remove" size={20} color="#fff" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => openEditModal(item)}
                  >
                    <MaterialIcons name="edit" size={18} color="#fff" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.quantityBtn}
                    onPress={() => handleQuickIncrement(item.id, item.cantidad)}
                  >
                    <MaterialIcons name="add" size={20} color="#fff" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(item.id)}
                  >
                    <MaterialIcons name="delete" size={18} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Modal de Edición */}
        <Modal
          animationType="slide"
          transparent={true}
          visible={editModalVisible}
          onRequestClose={() => setEditModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Editar Cantidad</Text>
              <Text style={styles.modalItemName}>{editingItem?.nombre}</Text>

              <TextInput
                style={styles.modalInput}
                placeholder="Nueva cantidad"
                keyboardType="numeric"
                value={editCantidad}
                onChangeText={setEditCantidad}
              />

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.cancelBtn]}
                  onPress={() => setEditModalVisible(false)}
                >
                  <Text style={styles.modalBtnText}>Cancelar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtn, styles.confirmBtn]}
                  onPress={handleUpdate}
                >
                  <Text style={styles.modalBtnText}>Actualizar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#eef2f3", padding: 16 },
  header: {
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
    color: "#004d40",
  },
  section: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 12,
    color: "#00796b",
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    backgroundColor: "#fafafa",
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    fontSize: 16,
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    backgroundColor: "#fafafa",
    marginBottom: 12,
    overflow: "hidden",
  },
  picker: {
    width: "100%",
  },
  btnAdd: {
    backgroundColor: "#00796b",
    padding: 14,
    borderRadius: 8,
    marginTop: 6,
  },
  btnText: {
    color: "#fff",
    fontWeight: "bold",
    textAlign: "center",
    fontSize: 16,
  },

  // Estadísticas
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  statItem: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    flex: 1,
    marginHorizontal: 4,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#00796b",
  },
  statLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
  },

  // Tarjetas de items
  card: {
    backgroundColor: "#f9f9f9",
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#00796b",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  itemInfo: {
    flex: 1,
    marginLeft: 8,
  },
  itemName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#004d40"
  },
  itemCategory: {
    color: "#666",
    fontSize: 12,
    marginTop: 2,
  },
  itemQuantity: {
    fontSize: 14,
    fontWeight: "bold",
  },
  cardActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  quantityBtn: {
    backgroundColor: "#0288d1",
    padding: 6,
    borderRadius: 6,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  editBtn: {
    backgroundColor: "#ff9800",
    padding: 6,
    borderRadius: 6,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtn: {
    backgroundColor: "#d32f2f",
    padding: 6,
    borderRadius: 6,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },

  // Estados vacíos
  emptyState: {
    alignItems: "center",
    padding: 20,
  },
  emptyText: {
    textAlign: "center",
    color: "#777",
    marginTop: 8,
    fontSize: 16,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 12,
    width: "85%",
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#00796b",
    textAlign: "center",
  },
  modalItemName: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 16,
    color: "#333",
  },
  modalInput: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 16,
    textAlign: "center",
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  modalBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 6,
  },
  cancelBtn: {
    backgroundColor: "#757575",
  },
  confirmBtn: {
    backgroundColor: "#00796b",
  },
  modalBtnText: {
    color: "#fff",
    fontWeight: "bold",
    textAlign: "center",
  },
});