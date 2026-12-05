package vn.futurix.gold;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import jakarta.persistence.EntityManager;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.catalog.entities.Product;
import vn.futurix.gold.features.catalog.enums.ProductStatus;
import vn.futurix.gold.features.catalog.repositories.ProductRepository;
import vn.futurix.gold.features.inventory.entities.*;
import vn.futurix.gold.features.inventory.repositories.ReceiptRepository;
import vn.futurix.gold.features.inventory.services.ReceiptService;
import java.util.*;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class ReceiptDeletionTests {
    @Mock ReceiptRepository receipts;
    @Mock ProductRepository products;
    @Mock CurrentAccountService current;
    @Mock(answer = Answers.RETURNS_DEEP_STUBS) EntityManager em;
    @InjectMocks ReceiptService service;
    UUID id = UUID.randomUUID();
    Receipt receipt;
    Product product;

    @BeforeEach void setup() {
        receipt = new Receipt();
        Warehouse warehouse = new Warehouse();
        warehouse.setId(1L);
        receipt.setWarehouse(warehouse);
        product = new Product();
        product.setId(2L);
        product.setStatus(ProductStatus.IN_STOCK);
        product.setWarehouse(warehouse);
        ReceiptLine line = new ReceiptLine();
        line.setProduct(product);
        receipt.getLines().add(line);
        when(receipts.findByUuidAndDeletedAtIsNull(id)).thenReturn(Optional.of(receipt));
        when(products.lockByIds(List.of(2L))).thenReturn(List.of(product));
    }
    @Test void rejectsSoldStock() {
        product.setStatus(ProductStatus.SOLD);
        assertThrows(ApiException.class, () -> service.delete(id));
        assertNull(receipt.getDeletedAt());
        verify(receipts, never()).saveAndFlush(any());
    }
    @Test void rejectsReferencedStock() {
        when(em.createNativeQuery("select count(*) from sales.invoice_lines where product_id = :id", Long.class).setParameter("id", 2L).getSingleResult()).thenReturn(1L);
        assertThrows(ApiException.class, () -> service.delete(id));
        assertEquals(ProductStatus.IN_STOCK, product.getStatus());
        verify(receipts, never()).saveAndFlush(any());
    }
    @Test void removesUnreferencedStockFromInventoryAndSoftDeletesReceipt() {
        for (String table : List.of("sales.invoice_lines", "inventory.issue_lines", "inventory.transfer_lines", "inventory.stocktake_lines")) {
            when(em.createNativeQuery("select count(*) from " + table + " where product_id = :id", Long.class).setParameter("id", 2L).getSingleResult()).thenReturn(0L);
        }
        when(current.currentAccountId()).thenReturn(7L);
        service.delete(id);
        assertEquals(ProductStatus.DRAFT, product.getStatus());
        assertNull(product.getWarehouse());
        assertNotNull(receipt.getDeletedAt());
        assertEquals(7L, receipt.getDeletedBy());
        verify(receipts).saveAndFlush(receipt);
    }
}
