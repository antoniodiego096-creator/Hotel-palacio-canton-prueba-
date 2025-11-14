import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  RefreshControl,
  Modal,
  ActivityIndicator,
  Dimensions
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { MaterialIcons } from "@expo/vector-icons";
import { collection, addDoc, onSnapshot, updateDoc, doc, deleteDoc, query, orderBy } from "firebase/firestore";
import { db } from "../../../firebase/config";

const { width } = Dimensions.get('window');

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

export default function InventarioCamarista() {
  const [nombre, setNombre] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [categoria, setCategoria] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [filteredItems, setFilteredItems] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [editCantidad, setEditCantidad] = useState("");
  const [loading, setLoading] = useState(false);

  const categorias = [
    "Productos de limpieza",
    "Sábanas / Toallas",
    "Artículos de baño",
    "Amenidades",
    "Desechables",
    "Otros"
  ];

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    filterItems();
  }, [items, searchQuery, selectedCategory]);

  const loadData = () => {
    const q = query(collection(db, "inventarioCamarista"), orderBy("fecha", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setItems(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  };

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 1000);
  };

  const filterItems = () => {
    let filtered = items;

    // Filtro por búsqueda
    if (searchQuery) {
      filtered = filtered.filter(item =>
        item.nombre.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.categoria.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Filtro por categoría
    if (selectedCategory !== "all") {
      filtered = filtered.filter(item => item.categoria === selectedCategory);
    }

    setFilteredItems(filtered);
  };

  const handleAdd = async () => {
    if (!nombre.trim() || !cantidad.trim() || !categoria) {
      showMessage("Error", "Completa todos los campos");
      return;
    }

    if (isNaN(parseInt(cantidad)) || parseInt(cantidad) <= 0) {
      showMessage("Error", "La cantidad debe ser un número válido");
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, "inventarioCamarista"), {
        nombre: nombre.trim(),
        cantidad: parseInt(cantidad),
        categoria,
        fecha: new Date(),
        minStock: 5, // Stock mínimo para alertas
        lastUpdated: new Date()
      });
      setNombre("");
      setCantidad("");
      setCategoria("");
      showMessage("Éxito", "Artículo agregado al inventario");
    } catch (error) {
      console.error("Error agregando artículo:", error);
      showMessage("Error", "No se pudo agregar el artículo");
    } finally {
      setLoading(false);
    }
  };

  const openEditModal = (item: any) => {
    setEditingItem(item);
    setEditCantidad(item.cantidad.toString());
    setEditModalVisible(true);
  };

  const handleUpdate = async () => {
    if (!editingItem || isNaN(parseInt(editCantidad)) || parseInt(editCantidad) < 0) {
      showMessage("Error", "Cantidad inválida");
      return;
    }

    setLoading(true);
    try {
      await updateDoc(doc(db, "inventarioCamarista", editingItem.id), {
        cantidad: parseInt(editCantidad),
        lastUpdated: new Date()
      });
      setEditModalVisible(false);
      setEditingItem(null);
      setEditCantidad("");
      showMessage("Éxito", "Cantidad actualizada correctamente");
    } catch (error) {
      console.error("Error actualizando cantidad:", error);
      showMessage("Error", "No se pudo actualizar la cantidad");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickIncrement = async (id: string, currentCantidad: number) => {
    try {
      await updateDoc(doc(db, "inventarioCamarista", id), {
        cantidad: currentCantidad + 1,
        lastUpdated: new Date()
      });
    } catch (error) {
      console.error("Error incrementando cantidad:", error);
      showMessage("Error", "No se pudo incrementar la cantidad");
    }
  };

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
      await updateDoc(doc(db, "inventarioCamarista", id), {
        cantidad: currentCantidad - 1,
        lastUpdated: new Date()
      });
    } catch (error) {
      console.error("Error decrementando cantidad:", error);
      showMessage("Error", "No se pudo decrementar la cantidad");
    }
  };

  const handleDelete = async (id: string) => {
    showAlert(
      "Confirmar eliminación",
      "¿Estás seguro de que quieres eliminar este artículo del inventario?",
      async () => {
        try {
          await deleteDoc(doc(db, "inventarioCamarista", id));
          showMessage("Éxito", "Artículo eliminado correctamente");
        } catch (error) {
          console.error("Error eliminando artículo:", error);
          showMessage("Error", "No se pudo eliminar el artículo");
        }
      }
    );
  };

  // Cálculos de estadísticas
  const stats = {
    totalArticulos: items.reduce((sum, i) => sum + (i.cantidad || 0), 0),
    productosBajoStock: items.filter(i => i.cantidad <= 5).length,
    productosAgotados: items.filter(i => i.cantidad === 0).length,
    totalItems: items.length,
    categoriasUnicas: [...new Set(items.map(i => i.categoria))].length
  };

  const getQuantityColor = (cantidad: number) => {
    if (cantidad === 0) return "#f44336";
    if (cantidad <= 5) return "#ff9800";
    return "#4caf50";
  };

  const getCategoryIcon = (categoria: string) => {
    switch (categoria) {
      case "Productos de limpieza": return "cleaning-services";
      case "Sábanas / Toallas": return "bed";
      case "Artículos de baño": return "bathtub";
      case "Amenidades": return "spa";
      case "Desechables": return "layers";
      default: return "inventory";
    }
  };

  const StatCard = ({ title, value, icon, color, subtitle }: any) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <View style={styles.statHeader}>
        <MaterialIcons name={icon} size={24} color={color} />
        <Text style={styles.statValue}>{value}</Text>
      </View>
      <Text style={styles.statTitle}>{title}</Text>
      {subtitle && <Text style={styles.statSubtitle}>{subtitle}</Text>}
    </View>
  );

  const InventoryCard = ({ item }: any) => (
    <View style={styles.inventoryCard}>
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
          <MaterialIcons name="remove" size={18} color="#fff" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.editBtn}
          onPress={() => openEditModal(item)}
        >
          <MaterialIcons name="edit" size={16} color="#fff" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quantityBtn}
          onPress={() => handleQuickIncrement(item.id, item.cantidad)}
        >
          <MaterialIcons name="add" size={18} color="#fff" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleDelete(item.id)}
        >
          <MaterialIcons name="delete" size={16} color="#fff" />
        </TouchableOpacity>
      </View>

      {item.cantidad <= 5 && (
        <View style={[
          styles.alertBanner,
          { backgroundColor: item.cantidad === 0 ? "#ffebee" : "#fff8e1" }
        ]}>
          <MaterialIcons
            name={item.cantidad === 0 ? "error" : "warning"}
            size={16}
            color={item.cantidad === 0 ? "#f44336" : "#ff9800"}
          />
          <Text style={[
            styles.alertText,
            { color: item.cantidad === 0 ? "#f44336" : "#ff9800" }
          ]}>
            {item.cantidad === 0 ? "AGOTADO" : "STOCK BAJO"}
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.header}>🧴 Inventario de Limpieza</Text>

      {/* Estadísticas Rápidas */}
      <View style={styles.statsContainer}>
        <StatCard
          title="Total"
          value={stats.totalArticulos}
          icon="inventory"
          color="#00796b"
          subtitle="Productos"
        />
        <StatCard
          title="Bajo Stock"
          value={stats.productosBajoStock}
          icon="warning"
          color="#ff9800"
          subtitle="Alerta"
        />
        <StatCard
          title="Agotados"
          value={stats.productosAgotados}
          icon="error"
          color="#f44336"
          subtitle="Urgente"
        />
        <StatCard
          title="Categorías"
          value={stats.categoriasUnicas}
          icon="category"
          color="#673ab7"
          subtitle="Tipos"
        />
      </View>

      {/* Formulario de Agregar */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>➕ Agregar Nuevo Producto</Text>

        <TextInput
          style={styles.input}
          placeholder="Nombre del producto (ej. Jabón líquido, Toallas...) "
          value={nombre}
          onChangeText={setNombre}
        />

        <TextInput
          style={styles.input}
          placeholder="Cantidad en stock"
          keyboardType="numeric"
          value={cantidad}
          onChangeText={setCantidad}
        />

        <View style={styles.pickerWrapper}>
          <Picker
            selectedValue={categoria}
            onValueChange={setCategoria}
            style={styles.picker}
          >
            <Picker.Item label="🏷️ Selecciona categoría" value="" />
            {categorias.map((cat) => (
              <Picker.Item key={cat} label={cat} value={cat} />
            ))}
          </Picker>
        </View>

        <TouchableOpacity
          style={[
            styles.btnAdd,
            loading && styles.btnDisabled
          ]}
          onPress={handleAdd}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.btnText}>➕ Agregar Producto</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Filtros y Búsqueda */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🔍 Buscar y Filtrar</Text>

        <TextInput
          style={styles.input}
          placeholder="Buscar por nombre o categoría..."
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

      {/* Lista de Inventario */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            📋 Inventario ({filteredItems.length} productos)
          </Text>
          <Text style={styles.resultsInfo}>
            {searchQuery || selectedCategory !== "all" ? "Filtros aplicados" : "Todos los productos"}
          </Text>
        </View>

        {filteredItems.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialIcons name="inventory" size={48} color="#ccc" />
            <Text style={styles.emptyTitle}>No hay productos</Text>
            <Text style={styles.emptyText}>
              {searchQuery || selectedCategory !== "all"
                ? "No se encontraron productos con los filtros aplicados"
                : "Agrega productos al inventario usando el formulario de arriba"
              }
            </Text>
          </View>
        ) : (
          filteredItems.map((item) => (
            <InventoryCard key={item.id} item={item} />
          ))
        )}
      </View>

      {/* Alertas Importantes */}
      {(stats.productosAgotados > 0 || stats.productosBajoStock > 0) && (
        <View style={styles.importantAlert}>
          <MaterialIcons name="notifications" size={24} color="#f44336" />
          <View style={styles.alertContent}>
            <Text style={styles.alertTitle}>⚠️ Alertas de Stock</Text>
            <Text style={styles.alertText}>
              {stats.productosAgotados > 0 && `${stats.productosAgotados} productos agotados • `}
              {stats.productosBajoStock > 0 && `${stats.productosBajoStock} con stock bajo`}
            </Text>
          </View>
        </View>
      )}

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
            <Text style={styles.modalItemCategory}>{editingItem?.categoria}</Text>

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
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalBtnText}>Actualizar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          💡 Mantén el stock actualizado para un servicio eficiente
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
    padding: 16
  },
  header: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
    color: "#004d40",
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 12,
    marginHorizontal: 4,
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  statHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  statTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#333",
    marginBottom: 2,
  },
  statSubtitle: {
    fontSize: 10,
    color: "#666",
  },
  section: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#004d40",
    marginBottom: 4,
  },
  resultsInfo: {
    fontSize: 12,
    color: "#666",
    fontStyle: "italic",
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
  btnDisabled: {
    opacity: 0.6,
  },
  btnText: {
    color: "#fff",
    fontWeight: "bold",
    textAlign: "center",
    fontSize: 16,
  },
  inventoryCard: {
    backgroundColor: "#f9f9f9",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#00796b",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  itemName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#004d40",
    marginBottom: 2,
  },
  itemCategory: {
    fontSize: 12,
    color: "#666",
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
    padding: 8,
    borderRadius: 6,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  editBtn: {
    backgroundColor: "#ff9800",
    padding: 8,
    borderRadius: 6,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtn: {
    backgroundColor: "#d32f2f",
    padding: 8,
    borderRadius: 6,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    borderRadius: 6,
    marginTop: 8,
  },
  alertText: {
    fontSize: 12,
    fontWeight: "bold",
    marginLeft: 6,
  },
  emptyState: {
    alignItems: "center",
    padding: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#666",
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: "#999",
    textAlign: "center",
    lineHeight: 20,
  },
  importantAlert: {
    backgroundColor: "#ffebee",
    padding: 16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#f44336",
  },
  alertContent: {
    flex: 1,
    marginLeft: 12,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#c62828",
    marginBottom: 4,
  },
  alertText: {
    fontSize: 14,
    color: "#c62828",
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#fff",
    padding: 24,
    borderRadius: 16,
    width: "100%",
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#004d40",
    marginBottom: 8,
    textAlign: "center",
  },
  modalItemName: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 4,
    color: "#333",
  },
  modalItemCategory: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 16,
    color: "#666",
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
    alignItems: "center",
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
    fontSize: 16,
  },
  footer: {
    alignItems: "center",
    padding: 20,
  },
  footerText: {
    fontSize: 12,
    color: "#666",
    fontStyle: "italic",
    textAlign: "center",
  },
});