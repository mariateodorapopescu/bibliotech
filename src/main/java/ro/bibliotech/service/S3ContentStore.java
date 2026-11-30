package ro.bibliotech.service;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import ro.bibliotech.entity.FileContent;
import ro.bibliotech.repository.FileContentRepository;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.net.URI;
import java.util.Optional;
import java.util.UUID;

/**
 * Continutul in MinIO sau Amazon S3 (orice server cu API S3). Un fisier = un obiect cu cheia id-ului sau.
 * Citirea cade inapoi pe MySQL daca obiectul nu exista inca in S3, deci poti trece pe S3 inainte de migrare.
 * Stergerea obiectului se face DUPA commit, ca o tranzactie anulata sa nu lase metadate fara continut.
 */
@Component
@ConditionalOnProperty(name = "bibliotech.storage.type", havingValue = "s3")
public class S3ContentStore implements ContentStore {

    private static final Logger log = LoggerFactory.getLogger(S3ContentStore.class);

    private final S3Client s3;
    private final String bucket;
    private final FileContentRepository fallback;

    public S3ContentStore(@Value("${bibliotech.storage.s3.endpoint}") String endpoint,
                          @Value("${bibliotech.storage.s3.bucket}") String bucket,
                          @Value("${bibliotech.storage.s3.region:us-east-1}") String region,
                          @Value("${bibliotech.storage.s3.access-key}") String accessKey,
                          @Value("${bibliotech.storage.s3.secret-key}") String secretKey,
                          FileContentRepository fallback) {
        this.bucket = bucket;
        this.fallback = fallback;
        this.s3 = S3Client.builder()
                .endpointOverride(URI.create(endpoint))
                .region(Region.of(region))
                .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey)))
                .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).build()) // MinIO: bucket in cale, nu in subdomeniu
                .httpClient(UrlConnectionHttpClient.builder().build())
                .build();
    }

    /** Creeaza bucket-ul la prima pornire, daca lipseste. */
    @PostConstruct
    void ensureBucket() {
        try {
            s3.headBucket(HeadBucketRequest.builder().bucket(bucket).build());
        } catch (NoSuchBucketException e) {
            s3.createBucket(CreateBucketRequest.builder().bucket(bucket).build());
            log.info("Bucket S3 creat: {}", bucket);
        }
    }

    @Override
    public void put(UUID id, byte[] data, String contentType) {
        s3.putObject(PutObjectRequest.builder().bucket(bucket).key(id.toString()).contentType(contentType).build(),
                RequestBody.fromBytes(data));
    }

    @Override
    public Optional<byte[]> get(UUID id) {
        try {
            return Optional.of(s3.getObjectAsBytes(GetObjectRequest.builder().bucket(bucket).key(id.toString()).build()).asByteArray());
        } catch (NoSuchKeyException e) {
            return fallback.findById(id).map(FileContent::getData); // inca nemigrat din MySQL
        }
    }

    @Override
    public void delete(UUID id) {
        Runnable remove = () -> s3.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(id.toString()).build());
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    try {
                        remove.run();
                    } catch (RuntimeException e) {
                        log.warn("Obiectul {} nu a putut fi sters din S3: {}", id, e.getMessage());
                    }
                }
            });
        } else {
            remove.run();
        }
    }
}
