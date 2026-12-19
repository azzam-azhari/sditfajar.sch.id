-- ==============================================================================
-- 048 - IMPORT MASSAL BIODATA LENGKAP (v2.0) UNTUK GURU, SISWA & WALI MURID
-- Memperbarui public.import_csv_batch agar menyimpan seluruh kolom baru dari
-- migrasi 045 (teachers + teacher_personal_data), 046 (students +
-- student_personal_data), dan 047 (parents + parent_personal_data) serta tetap
-- kompatibel mundur (backward-compatible) dengan berkas CSV versi 1.0.
-- Hak eksekusi tetap eksklusif untuk service_role.
-- Idempotent: aman dijalankan ulang.
-- ==============================================================================

create or replace function public.import_csv_batch(
  p_type text,
  p_actor uuid,
  p_rows jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  r jsonb;
  v_student_id uuid;
  v_teacher_id uuid;
  v_parent_id uuid;
  v_classroom_id uuid;
  v_batch_id uuid;
  v_count int := 0;
  v_status text;
  v_is_active boolean;
  v_login text;
  v_address text;
  v_has_kip boolean;
  v_is_certified boolean;
  v_is_primary boolean;
begin
  if p_type not in ('siswa', 'guru', 'wali_murid') then
    raise exception 'Tipe import tidak dikenal: %', p_type;
  end if;

  for r in select * from jsonb_array_elements(p_rows)
  loop
    if p_type = 'siswa' then
      v_status := coalesce(nullif(btrim(r->>'status'), ''), 'aktif');
      v_is_active := (v_status = 'aktif');
      v_login := coalesce(nullif(btrim(r->>'login_identifier'), ''), btrim(r->>'nis'));
      v_address := coalesce(
        nullif(btrim(r->>'domicile_address'), ''),
        nullif(btrim(r->>'kk_address'), ''),
        nullif(btrim(r->>'address'), '')
      );
      v_has_kip := coalesce((r->>'has_kip')::boolean, false);

      insert into public.profiles (id, name, email, login_identifier, role, is_active, must_change_password)
      values (
        (r->>'profile_id')::uuid,
        r->>'name',
        r->>'email',
        v_login,
        'murid',
        v_is_active,
        true
      );

      insert into public.students (
        profile_id,
        nis,
        nisn,
        nickname,
        gender,
        birth_place,
        birth_date,
        address,
        status,
        is_active,
        enrollment_date,
        previous_school,
        has_kip,
        kip_number,
        hobby,
        special_notes
      )
      values (
        (r->>'profile_id')::uuid,
        btrim(r->>'nis'),
        nullif(btrim(r->>'nisn'), ''),
        nullif(btrim(r->>'nickname'), ''),
        r->>'gender',
        nullif(btrim(r->>'birth_place'), ''),
        (r->>'birth_date')::date,
        v_address,
        v_status,
        v_is_active,
        nullif(btrim(r->>'enrollment_date'), '')::date,
        nullif(btrim(r->>'previous_school'), ''),
        v_has_kip,
        case when v_has_kip then nullif(btrim(r->>'kip_number'), '') else null end,
        nullif(btrim(r->>'hobby'), ''),
        nullif(btrim(r->>'special_notes'), '')
      )
      returning id into v_student_id;

      if coalesce(
        nullif(btrim(r->>'nik'), ''),
        nullif(btrim(r->>'kk_number'), ''),
        nullif(btrim(r->>'birth_certificate_number'), ''),
        nullif(btrim(r->>'religion'), ''),
        nullif(btrim(r->>'citizenship'), ''),
        nullif(btrim(r->>'child_number'), ''),
        nullif(btrim(r->>'total_siblings'), ''),
        nullif(btrim(r->>'living_with'), ''),
        nullif(btrim(r->>'transportation'), ''),
        nullif(btrim(r->>'kk_address'), ''),
        v_address,
        nullif(btrim(r->>'blood_type'), ''),
        nullif(btrim(r->>'height_cm'), ''),
        nullif(btrim(r->>'weight_kg'), ''),
        nullif(btrim(r->>'medical_history'), ''),
        nullif(btrim(r->>'special_needs'), '')
      ) is not null then
        insert into public.student_personal_data (
          student_id,
          nik,
          kk_number,
          birth_certificate_number,
          religion,
          citizenship,
          child_number,
          total_siblings,
          living_with,
          transportation,
          kk_address,
          domicile_address,
          blood_type,
          height_cm,
          weight_kg,
          medical_history,
          special_needs
        )
        values (
          v_student_id,
          nullif(btrim(r->>'nik'), ''),
          nullif(btrim(r->>'kk_number'), ''),
          nullif(btrim(r->>'birth_certificate_number'), ''),
          nullif(btrim(r->>'religion'), ''),
          nullif(btrim(r->>'citizenship'), ''),
          nullif(btrim(r->>'child_number'), '')::int,
          nullif(btrim(r->>'total_siblings'), '')::int,
          nullif(btrim(r->>'living_with'), ''),
          nullif(btrim(r->>'transportation'), ''),
          nullif(btrim(r->>'kk_address'), ''),
          v_address,
          nullif(btrim(r->>'blood_type'), ''),
          nullif(btrim(r->>'height_cm'), '')::int,
          nullif(btrim(r->>'weight_kg'), '')::numeric(5,1),
          nullif(btrim(r->>'medical_history'), ''),
          nullif(btrim(r->>'special_needs'), '')
        )
        on conflict (student_id) do update set
          nik = excluded.nik,
          kk_number = excluded.kk_number,
          birth_certificate_number = excluded.birth_certificate_number,
          religion = excluded.religion,
          citizenship = excluded.citizenship,
          child_number = excluded.child_number,
          total_siblings = excluded.total_siblings,
          living_with = excluded.living_with,
          transportation = excluded.transportation,
          kk_address = excluded.kk_address,
          domicile_address = excluded.domicile_address,
          blood_type = excluded.blood_type,
          height_cm = excluded.height_cm,
          weight_kg = excluded.weight_kg,
          medical_history = excluded.medical_history,
          special_needs = excluded.special_needs;
      end if;

      if coalesce(btrim(r->>'classroom_name'), '') <> '' then
        -- Nama rombel hanya unik per tahun ajaran: pakai rombel tahun ajaran aktif saja.
        select c.id into v_classroom_id
        from public.classrooms c
        join public.academic_years ay on ay.id = c.academic_year_id and ay.is_active
        where lower(trim(c.name)) = lower(trim(r->>'classroom_name'))
        limit 1;

        if v_classroom_id is null then
          raise exception 'Rombel "%" untuk NIS % tidak ditemukan pada tahun ajaran aktif', r->>'classroom_name', r->>'nis';
        end if;

        insert into public.class_students (classroom_id, student_id, status)
        values (v_classroom_id, v_student_id, 'active');
      end if;

    elsif p_type = 'guru' then
      v_status := coalesce(nullif(btrim(r->>'status'), ''), 'aktif');
      v_is_active := (v_status = 'aktif');
      v_login := coalesce(nullif(btrim(r->>'login_identifier'), ''), lower(btrim(r->>'email')));
      v_is_certified := coalesce((r->>'is_certified')::boolean, false);

      insert into public.profiles (id, name, email, login_identifier, role, phone, is_active, must_change_password)
      values (
        (r->>'profile_id')::uuid,
        r->>'name',
        lower(btrim(r->>'email')),
        v_login,
        'guru',
        nullif(btrim(r->>'phone'), ''),
        v_is_active,
        true
      );

      insert into public.teachers (
        profile_id,
        nuptk,
        first_name,
        last_name,
        title_prefix,
        title_suffix,
        gender,
        status,
        is_active,
        employment_type,
        niy,
        join_date,
        last_education,
        education_major,
        university,
        specialization,
        is_certified,
        nrg,
        bio
      )
      values (
        (r->>'profile_id')::uuid,
        btrim(r->>'nuptk'),
        nullif(btrim(r->>'first_name'), ''),
        coalesce(nullif(btrim(r->>'last_name'), ''), ''),
        nullif(btrim(r->>'title_prefix'), ''),
        nullif(btrim(r->>'title_suffix'), ''),
        nullif(btrim(r->>'gender'), ''),
        v_status,
        v_is_active,
        nullif(btrim(r->>'employment_type'), ''),
        nullif(btrim(r->>'niy'), ''),
        nullif(btrim(r->>'join_date'), '')::date,
        nullif(btrim(r->>'last_education'), ''),
        nullif(btrim(r->>'education_major'), ''),
        nullif(btrim(r->>'university'), ''),
        nullif(btrim(r->>'specialization'), ''),
        v_is_certified,
        case when v_is_certified then nullif(btrim(r->>'nrg'), '') else null end,
        nullif(btrim(r->>'bio'), '')
      )
      returning id into v_teacher_id;

      if coalesce(
        nullif(btrim(r->>'nik'), ''),
        nullif(btrim(r->>'birth_place'), ''),
        nullif(btrim(r->>'birth_date'), ''),
        nullif(btrim(r->>'religion'), ''),
        nullif(btrim(r->>'marital_status'), ''),
        nullif(btrim(r->>'blood_type'), ''),
        nullif(btrim(r->>'ktp_address'), ''),
        nullif(btrim(r->>'domicile_address'), ''),
        nullif(btrim(r->>'emergency_contact_name'), ''),
        nullif(btrim(r->>'emergency_contact_relation'), ''),
        nullif(btrim(r->>'emergency_contact_phone'), '')
      ) is not null then
        insert into public.teacher_personal_data (
          teacher_id,
          nik,
          birth_place,
          birth_date,
          religion,
          marital_status,
          blood_type,
          ktp_address,
          domicile_address,
          emergency_contact_name,
          emergency_contact_relation,
          emergency_contact_phone
        )
        values (
          v_teacher_id,
          nullif(btrim(r->>'nik'), ''),
          nullif(btrim(r->>'birth_place'), ''),
          nullif(btrim(r->>'birth_date'), '')::date,
          nullif(btrim(r->>'religion'), ''),
          nullif(btrim(r->>'marital_status'), ''),
          nullif(btrim(r->>'blood_type'), ''),
          nullif(btrim(r->>'ktp_address'), ''),
          nullif(btrim(r->>'domicile_address'), ''),
          nullif(btrim(r->>'emergency_contact_name'), ''),
          nullif(btrim(r->>'emergency_contact_relation'), ''),
          nullif(btrim(r->>'emergency_contact_phone'), '')
        )
        on conflict (teacher_id) do update set
          nik = excluded.nik,
          birth_place = excluded.birth_place,
          birth_date = excluded.birth_date,
          religion = excluded.religion,
          marital_status = excluded.marital_status,
          blood_type = excluded.blood_type,
          ktp_address = excluded.ktp_address,
          domicile_address = excluded.domicile_address,
          emergency_contact_name = excluded.emergency_contact_name,
          emergency_contact_relation = excluded.emergency_contact_relation,
          emergency_contact_phone = excluded.emergency_contact_phone;
      end if;

    else -- wali_murid
      v_login := coalesce(nullif(btrim(r->>'login_identifier'), ''), btrim(r->>'phone'));
      v_address := coalesce(
        nullif(btrim(r->>'domicile_address'), ''),
        nullif(btrim(r->>'ktp_address'), ''),
        nullif(btrim(r->>'address'), '')
      );

      if (r->>'is_new')::boolean then
        insert into public.profiles (id, name, email, login_identifier, role, phone, is_active, must_change_password)
        values (
          (r->>'profile_id')::uuid,
          r->>'parent_name',
          r->>'email',
          v_login,
          'wali_murid',
          btrim(r->>'phone'),
          true,
          true
        )
        on conflict (id) do nothing; -- satu wali bisa muncul di beberapa baris (beberapa anak)

        insert into public.parents (profile_id, gender, occupation, workplace, address, notes)
        values (
          (r->>'profile_id')::uuid,
          nullif(btrim(r->>'gender'), ''),
          nullif(btrim(r->>'occupation'), ''),
          nullif(btrim(r->>'workplace'), ''),
          v_address,
          nullif(btrim(r->>'notes'), '')
        )
        on conflict (profile_id) do nothing;
      end if;

      select p.id into v_parent_id from public.parents p where p.profile_id = (r->>'profile_id')::uuid;
      if v_parent_id is null then
        raise exception 'Data wali murid % tidak ditemukan', r->>'phone';
      end if;

      if (r->>'is_new')::boolean and coalesce(
        nullif(btrim(r->>'nik'), ''),
        nullif(btrim(r->>'birth_place'), ''),
        nullif(btrim(r->>'birth_date'), ''),
        nullif(btrim(r->>'religion'), ''),
        nullif(btrim(r->>'last_education'), ''),
        nullif(btrim(r->>'monthly_income'), ''),
        nullif(btrim(r->>'alternate_phone'), ''),
        nullif(btrim(r->>'ktp_address'), ''),
        v_address
      ) is not null then
        insert into public.parent_personal_data (
          parent_id,
          nik,
          birth_place,
          birth_date,
          religion,
          last_education,
          monthly_income,
          alternate_phone,
          ktp_address,
          domicile_address
        )
        values (
          v_parent_id,
          nullif(btrim(r->>'nik'), ''),
          nullif(btrim(r->>'birth_place'), ''),
          nullif(btrim(r->>'birth_date'), '')::date,
          nullif(btrim(r->>'religion'), ''),
          nullif(btrim(r->>'last_education'), ''),
          nullif(btrim(r->>'monthly_income'), ''),
          nullif(btrim(r->>'alternate_phone'), ''),
          nullif(btrim(r->>'ktp_address'), ''),
          v_address
        )
        on conflict (parent_id) do nothing;
      end if;

      -- Tanpa student_nis: hanya akun wali, anak ditautkan manual.
      if coalesce(btrim(r->>'student_nis'), '') <> '' then
        select s.id into v_student_id from public.students s where s.nis = btrim(r->>'student_nis');
        if v_student_id is null then
          raise exception 'Siswa dengan NIS % tidak ditemukan', r->>'student_nis';
        end if;

        v_is_primary := coalesce((r->>'is_primary')::boolean, true);
        if v_is_primary then
          update public.parent_students
          set is_primary = false
          where student_id = v_student_id
            and parent_id <> v_parent_id;
        end if;

        insert into public.parent_students (parent_id, student_id, relationship, is_primary)
        values (v_parent_id, v_student_id, r->>'relationship', v_is_primary)
        on conflict (parent_id, student_id) do nothing;
      end if;
    end if;

    v_count := v_count + 1;
  end loop;

  insert into public.import_batches (imported_by, entity_type, template_version, total_rows, success_rows, failed_rows)
  values (p_actor, p_type, '2.0', v_count, v_count, 0)
  returning id into v_batch_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    p_actor,
    'commit_csv_batch',
    'import_batches',
    v_batch_id,
    jsonb_build_object('type', p_type, 'template_version', '2.0', 'total_rows', v_count, 'success_rows', v_count)
  );

  return v_batch_id;
end;
$$;

revoke all on function public.import_csv_batch(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.import_csv_batch(text, uuid, jsonb) to service_role;
